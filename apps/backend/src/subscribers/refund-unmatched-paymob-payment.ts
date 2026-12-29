import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import type { ProviderWebhookPayload } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules, PaymentActions, PaymentWebhookEvents } from "@medusajs/framework/utils"
import { PAYMOB_WEBHOOK_PROVIDER, paymobOptions } from "../lib/payment-config"
import { refundIfUnmatched } from "../modules/paymob/recovery"

// Medusa deletes a payment session when the cart's total changes or the shopper
// starts paying again, but the old Paymob page still takes money for an hour.
// No order can come from such a payment, so it is returned. Failures are thrown
// so the Redis event bus retries.
export default async function refundUnmatchedPaymobPayment({ event, container }: SubscriberArgs<ProviderWebhookPayload>) {
  const options = event.data.provider === PAYMOB_WEBHOOK_PROVIDER ? paymobOptions() : undefined
  if (!options) return
  const payments = container.resolve(Modules.PAYMENT)
  // Also checks the signature.
  const { action } = await payments.getWebhookActionAndData(event.data)
  if (action !== PaymentActions.SUCCESSFUL) return
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const transactionId = (event.data.payload.data as { obj: { id: number } }).obj.id
  try {
    const refunded = await refundIfUnmatched(options, transactionId, async (id) => (await payments.listPaymentSessions({ id })).length > 0)
    if (refunded) logger.warn(`Refunded Paymob transaction ${transactionId}: its cart changed before it was paid`)
  } catch (error) {
    logger.error(`Paymob transaction ${transactionId} may need a manual refund: ${(error as Error).message}`)
    throw error
  }
}

export const config: SubscriberConfig = { event: PaymentWebhookEvents.WebhookReceived }
