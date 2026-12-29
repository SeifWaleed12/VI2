import type {
  AuthorizePaymentInput, AuthorizePaymentOutput, CancelPaymentInput, CancelPaymentOutput, CapturePaymentInput, CapturePaymentOutput,
  DeletePaymentInput, DeletePaymentOutput, GetPaymentStatusInput, GetPaymentStatusOutput, InitiatePaymentInput, InitiatePaymentOutput,
  Logger, ProviderWebhookPayload, RefundPaymentInput, RefundPaymentOutput, RetrievePaymentInput, RetrievePaymentOutput,
  UpdatePaymentInput, UpdatePaymentOutput, WebhookActionResult,
} from "@medusajs/framework/types"
import { AbstractPaymentProvider, MathBN, MedusaError, PaymentActions, PaymentSessionStatus } from "@medusajs/framework/utils"
import type { BigNumberInput } from "@medusajs/framework/types"
import type { PaymobOptions } from "../../lib/payment-config"
import { type BillingData, PaymobClient, PaymobError, type PaymobTransaction } from "./client"
import { isPaid, isSignedBy } from "./transaction"

// api/paymob-checkout.ts copies the signature here from the callback's address,
// which Medusa does not pass on.
export const SIGNATURE_HEADER = "x-paymob-hmac"

// What a payment session keeps. The storefront can read it, so it holds no
// secret and no customer details.
export type PaymobSessionData = {
  order_id?: number
  amount_cents?: number
  currency?: string
  checkout_url?: string
  transaction_id?: number
}

const toCents = (amount: BigNumberInput) => Math.round(MathBN.mult(amount, 100).toNumber())

export default class PaymobPaymentService extends AbstractPaymentProvider<PaymobOptions> {
  static identifier = "paymob"
  private readonly client: PaymobClient
  private readonly logger: Logger

  constructor(container: { logger: Logger }, private readonly options: PaymobOptions) {
    super(container, options)
    this.logger = container.logger
    this.client = new PaymobClient(options)
  }

  async initiatePayment({ amount, currency_code, data, context }: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    const reference = data?.session_id as string
    const billingData = data?.billing_data as BillingData | undefined
    // Medusa keeps what came in under "data" next to what is returned here, so
    // every key is set: customer details and an earlier payment are dropped.
    const session = { billing_data: undefined, order_id: undefined, amount_cents: undefined, currency: undefined, checkout_url: undefined, transaction_id: undefined }
    // After refunding an order it could not place, Medusa opens a new session by
    // itself. If that failed, the refunded payment would stay on the cart and
    // still count as paid, so it must not depend on Paymob. The shopper gets a
    // payable session by choosing to pay again.
    if (!billingData) return { id: reference, status: PaymentSessionStatus.PENDING, data: session }
    if (currency_code.toLowerCase() !== "egp") throw new MedusaError(MedusaError.Types.INVALID_DATA, "Card payments are in EGP only.")
    const amountCents = toCents(amount)
    const intention = await this.ask("start a payment", () =>
      this.client.createIntention({ amountCents, currency: "EGP", reference: context?.idempotency_key ?? reference, billingData }))
    return {
      id: String(intention.orderId),
      status: PaymentSessionStatus.PENDING,
      data: { ...session, order_id: intention.orderId, amount_cents: amountCents, currency: "EGP", checkout_url: intention.checkoutUrl },
    }
  }

  // Asks Paymob whether the money arrived; nothing the browser or a callback
  // says is enough. The errors leave the session open, because a shopper whose
  // card was declined can still pay on the same page.
  async authorizePayment({ data }: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const session = (data ?? {}) as PaymobSessionData
    const transaction = await this.latestTransaction(session)
    if (!transaction || transaction.pending) {
      throw new MedusaError(MedusaError.Types.PAYMENT_REQUIRES_MORE_ERROR, "The card payment is not finished yet.")
    }
    if (!isPaid(transaction)) {
      throw new MedusaError(MedusaError.Types.PAYMENT_AUTHORIZATION_ERROR, "The card payment did not go through.")
    }
    if (transaction.order.id !== session.order_id || transaction.amount_cents !== session.amount_cents || transaction.currency !== session.currency) {
      this.logger.error(`Paymob transaction ${transaction.id} does not match the payment it was made for (Paymob order ${session.order_id})`)
      throw new MedusaError(MedusaError.Types.PAYMENT_AUTHORIZATION_ERROR, "The card payment does not match this order.")
    }
    return { status: PaymentSessionStatus.CAPTURED, data: { ...session, transaction_id: transaction.id } }
  }

  async getPaymentStatus({ data }: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    const transaction = await this.latestTransaction((data ?? {}) as PaymobSessionData)
    return { status: transaction && isPaid(transaction) ? PaymentSessionStatus.CAPTURED : PaymentSessionStatus.PENDING, data }
  }

  // Paymob takes the money at once (owner decision 2026-12-29).
  async capturePayment({ data }: CapturePaymentInput): Promise<CapturePaymentOutput> {
    return { data }
  }

  async refundPayment({ data, amount }: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const { transaction_id } = (data ?? {}) as PaymobSessionData
    if (!transaction_id) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This payment has no Paymob transaction to refund.")
    await this.ask("refund a payment", () => this.client.refund(transaction_id, toCents(amount)))
    return { data }
  }

  // Paid money goes back through a refund, which Medusa records. Cancelling here
  // as well would hide it, and an order could then be placed on returned money.
  async cancelPayment({ data }: CancelPaymentInput): Promise<CancelPaymentOutput> {
    if ((data as PaymobSessionData | undefined)?.transaction_id) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This card payment was already taken. Refund it instead.")
    }
    return { data }
  }

  // Paymob cannot withdraw a payment link; it expires on its own. A payment made
  // on a deleted session is returned by subscribers/refund-unmatched-paymob-payment.ts.
  async deletePayment({ data }: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return { data }
  }

  async retrievePayment({ data }: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    return { data: { ...(await this.latestTransaction((data ?? {}) as PaymobSessionData)) } }
  }

  async updatePayment(_input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Start a new payment session instead of changing this one.")
  }

  async getWebhookActionAndData({ data, headers }: ProviderWebhookPayload["payload"]): Promise<WebhookActionResult> {
    const { type, obj } = data as { type?: unknown, obj?: PaymobTransaction }
    // Saved-card callbacks arrive at the same address; cards are not saved.
    if (type !== "TRANSACTION" || !obj) return { action: PaymentActions.NOT_SUPPORTED }
    if (!isSignedBy(this.options.hmacSecret, obj, headers[SIGNATURE_HEADER])) {
      this.logger.warn("Ignored a Paymob callback with a wrong signature")
      return { action: PaymentActions.NOT_SUPPORTED }
    }
    const sessionId = obj.order?.merchant_order_id
    if (!sessionId || !isPaid(obj)) return { action: PaymentActions.NOT_SUPPORTED }
    return { action: PaymentActions.SUCCESSFUL, data: { session_id: sessionId, amount: obj.amount_cents / 100 } }
  }

  private async latestTransaction({ order_id }: PaymobSessionData) {
    return order_id ? this.ask("check a payment", () => this.client.latestTransaction(order_id)) : null
  }

  // Paymob's own message goes to the log, never to the shopper.
  private async ask<T>(action: string, call: () => Promise<T>) {
    try {
      return await call()
    } catch (error) {
      if (!(error instanceof PaymobError)) throw error
      this.logger.error(`Could not ${action}: ${error.message}${error.detail ? ` - ${error.detail}` : ""}`)
      throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, error.outcomeUnknown
        ? `Could not ${action}: Paymob did not answer, so the result is unknown. Check Paymob before trying again.`
        : `Could not ${action}: Paymob refused it.`)
    }
  }
}
