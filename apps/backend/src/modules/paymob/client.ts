import type { PaymobOptions } from "../../lib/payment-config"

const API_URL = "https://accept.paymob.com"
const TIMEOUT_MS = 15_000
// The payment link stops working after an hour.
const LINK_LIFETIME_SECONDS = 3600

export type BillingData = {
  first_name: string
  last_name: string
  email: string
  phone_number: string
  street: string
  city: string
  country: string
}

// The fields this store reads from Paymob's transaction object.
export type PaymobTransaction = {
  id: number
  success: boolean
  pending: boolean
  amount_cents: number
  currency: string
  integration_id: number
  is_auth?: boolean
  is_voided?: boolean
  is_refunded?: boolean
  is_void?: boolean
  is_refund?: boolean
  has_parent_transaction?: boolean
  refunded_amount_cents?: number | null
  order: { id: number, merchant_order_id?: string | null }
}

export class PaymobError extends Error {
  // Without a status Paymob did not answer, so the outcome is unknown.
  constructor(message: string, readonly status?: number, readonly detail?: string) {
    super(message)
  }
  get outcomeUnknown() {
    return this.status === undefined || this.status >= 500
  }
}

export class PaymobClient {
  constructor(private readonly options: PaymobOptions) {}

  async createIntention(input: { amountCents: number, currency: string, reference: string, billingData: BillingData }) {
    const intention = await this.request<{ client_secret?: string, intention_order_id?: number }>("/v1/intention/", {
      method: "POST",
      authorization: `Token ${this.options.secretKey}`,
      body: {
        amount: input.amountCents,
        currency: input.currency,
        payment_methods: [this.options.cardIntegrationId],
        billing_data: input.billingData,
        special_reference: input.reference,
        expiration: LINK_LIFETIME_SECONDS,
        notification_url: this.options.notificationUrl,
        redirection_url: this.options.redirectionUrl,
      },
    })
    if (!intention.client_secret || !intention.intention_order_id) throw new PaymobError("Paymob returned an incomplete payment intention")
    const query = new URLSearchParams({ publicKey: this.options.publicKey, clientSecret: intention.client_secret })
    return { orderId: intention.intention_order_id, checkoutUrl: `https://eg.checkout.paymob.com/?${query}` }
  }

  // The latest transaction of a Paymob order, or null while nobody tried to pay.
  async latestTransaction(orderId: number) {
    const token = await this.authToken()
    return this.read(() => this.request<PaymobTransaction>("/api/ecommerce/orders/transaction_inquiry", {
      method: "POST",
      body: { auth_token: token, order_id: String(orderId) },
    })).catch((error: unknown) => {
      if (error instanceof PaymobError && error.status === 404) return null
      throw error
    })
  }

  async transaction(id: number) {
    const token = await this.authToken()
    return this.read(() => this.request<PaymobTransaction>(`/api/acceptance/transactions/${id}`, { method: "GET", authorization: `Bearer ${token}` }))
  }

  // A refund that got no answer may still have happened, and sending it again
  // could pay twice. So it is sent once, and Paymob's refunded total decides.
  async refund(transactionId: number, amountCents: number) {
    const refundedBefore = (await this.transaction(transactionId)).refunded_amount_cents ?? 0
    try {
      const refund = await this.request<{ success?: boolean, pending?: boolean }>("/api/acceptance/void_refund/refund", {
        method: "POST",
        authorization: `Token ${this.options.secretKey}`,
        body: { transaction_id: transactionId, amount_cents: amountCents },
      })
      if (!refund.success && !refund.pending) throw new PaymobError("Paymob declined the refund", 400)
    } catch (error) {
      if (!(error instanceof PaymobError) || !error.outcomeUnknown) throw error
      const refundedAfter = (await this.transaction(transactionId)).refunded_amount_cents ?? 0
      if (refundedAfter < refundedBefore + amountCents) throw error
    }
  }

  // shortcut: a new login per lookup, cache the token (valid one hour) if
  // lookups ever become frequent.
  private async authToken() {
    const { token } = await this.read(() => this.request<{ token?: string }>("/api/auth/tokens", { method: "POST", body: { api_key: this.options.apiKey } }))
    if (!token) throw new PaymobError("Paymob returned no login token")
    return token
  }

  // Reading twice is harmless, so a lookup gets one more try.
  private async read<T>(lookup: () => Promise<T>) {
    try {
      return await lookup()
    } catch (error) {
      if (error instanceof PaymobError && error.outcomeUnknown) return lookup()
      throw error
    }
  }

  private async request<T>(path: string, { method, authorization, body }: { method: string, authorization?: string, body?: object }): Promise<T> {
    let response: Response
    let text: string
    try {
      response = await fetch(`${API_URL}${path}`, {
        method,
        headers: { "Content-Type": "application/json", ...(authorization ? { Authorization: authorization } : {}) },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
      text = await response.text()
    } catch {
      throw new PaymobError(`Paymob did not answer ${path}`)
    }
    if (!response.ok) throw new PaymobError(`Paymob answered ${path} with ${response.status}`, response.status, text.slice(0, 300))
    try {
      return JSON.parse(text) as T
    } catch {
      throw new PaymobError(`Paymob answered ${path} with unreadable data`)
    }
  }
}
