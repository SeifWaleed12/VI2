import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules, PaymentActions } from "@medusajs/framework/utils"
import { processPaymentWorkflow } from "@medusajs/medusa/core-flows"
import { PAYMOB_PROVIDER_ID, paymobOptions } from "../lib/payment-config"
import { sessionIsPaid } from "../modules/paymob/recovery"

const MINUTE = 60 * 1000
// Younger payments are still being made, or their callback is on its way.
const MIN_AGE = 10 * MINUTE
const MAX_AGE = 24 * 60 * MINUTE

type Session = {
  id: string
  amount: number
  data: Record<string, unknown>
  payment_collection?: { cart?: { completed_at?: unknown } | null } | null
}

// Paymob's callback can be lost (a restart, an outage), which would leave a
// customer charged without an order. This asks Paymob about recent payments
// whose cart is not an order yet, and hands the paid ones to the workflow the
// callback would have started. That workflow places the order or, when it
// cannot, refunds the payment.
export async function reconcilePaymobPayments(container: MedusaContainer, now = Date.now(), signal?: AbortSignal) {
  const options = paymobOptions()
  if (!options) return 0
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "payment_session",
    fields: ["id", "amount", "data", "payment_collection.cart.completed_at"],
    filters: { provider_id: PAYMOB_PROVIDER_ID, created_at: { $gt: new Date(now - MAX_AGE), $lt: new Date(now - MIN_AGE) } },
  })
  let recovered = 0
  for (const session of data as unknown as Session[]) {
    signal?.throwIfAborted()
    const cart = session.payment_collection?.cart
    if (!cart || cart.completed_at) continue
    try {
      if (!await sessionIsPaid(options, session.data)) continue
      await processPaymentWorkflow(container).run({ input: { action: PaymentActions.SUCCESSFUL, data: { session_id: session.id, amount: session.amount } } })
      recovered++
    } catch (error) {
      logger.error(`Paymob payment session ${session.id} could not be checked: ${(error as Error).message}`)
    }
  }
  return recovered
}

export default async function reconcilePaymobPaymentsJob(container: MedusaContainer) {
  let entered = false
  const recovered = await container.resolve(Modules.LOCKING).execute("job:reconcile-paymob-payments", (signal?: AbortSignal) => {
    entered = true
    return reconcilePaymobPayments(container, Date.now(), signal)
  }, { timeout: 1, expire: 1500 }).catch((error: unknown) => {
    if (!entered && error instanceof MedusaError && error.type === MedusaError.Types.CONFLICT && error.message === "Timed-out acquiring lock.") return 0
    throw error
  })
  if (recovered) container.resolve(ContainerRegistrationKeys.LOGGER).warn(`Processed ${recovered} Paymob payments whose callback was missed`)
}

export const config = {
  name: "reconcile-paymob-payments",
  schedule: "*/30 * * * *",
}
