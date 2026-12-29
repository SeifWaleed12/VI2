import type { PaymobOptions } from "../../lib/payment-config"
import { PaymobClient } from "./client"
import type { PaymobSessionData } from "./service"
import { isPaid } from "./transaction"

// For payments Medusa has no record of, which its payment module cannot reach.

export async function sessionIsPaid(options: PaymobOptions, { order_id }: PaymobSessionData) {
  const transaction = order_id ? await new PaymobClient(options).latestTransaction(order_id) : null
  return !!transaction && isPaid(transaction)
}

// Returns the money of a payment whose session no longer exists. Paymob's own
// record says which session it was for, since a callback's copy is not signed.
// The merchant account may also take payments outside this store: those carry
// no payment session id and are left alone.
export async function refundIfUnmatched(options: PaymobOptions, transactionId: number, sessionExists: (id: string) => Promise<boolean>) {
  const client = new PaymobClient(options)
  const transaction = await client.transaction(transactionId)
  const sessionId = transaction.order.merchant_order_id
  if (!isPaid(transaction) || transaction.integration_id !== options.cardIntegrationId || !sessionId?.startsWith("payses_")) return false
  if (await sessionExists(sessionId)) return false
  await client.refund(transactionId, transaction.amount_cents)
  return true
}
