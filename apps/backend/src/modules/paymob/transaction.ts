import { createHmac, timingSafeEqual } from "node:crypto"
import type { PaymobTransaction } from "./client"

// The customer's money arrived and is still here. Refund and void transactions
// point to a parent, and also say "success".
export function isPaid(transaction: PaymobTransaction) {
  return transaction.success === true && !transaction.pending && !transaction.is_auth
    && !transaction.is_voided && !transaction.is_refunded
    && !transaction.is_void && !transaction.is_refund && !transaction.has_parent_transaction
}

// Paymob signs these values only, joined in this order. Everything else in a
// callback, including our own reference (merchant_order_id), can be altered by
// whoever holds a signed callback: never act on it without asking Paymob.
const SIGNED_FIELDS = [
  "amount_cents", "created_at", "currency", "error_occured", "has_parent_transaction", "id", "integration_id",
  "is_3d_secure", "is_auth", "is_capture", "is_refunded", "is_standalone_payment", "is_voided", "order.id", "owner",
  "pending", "source_data.pan", "source_data.sub_type", "source_data.type", "success",
]

export function signedText(transaction: object) {
  return SIGNED_FIELDS.map((path) => {
    const value = path.split(".").reduce<unknown>((parent, key) => (parent as Record<string, unknown> | null | undefined)?.[key], transaction)
    return String(value ?? "")
  }).join("")
}

export function isSignedBy(secret: string, transaction: object, signature: unknown) {
  if (typeof signature !== "string") return false
  const expected = createHmac("sha512", secret).update(signedText(transaction)).digest()
  const received = Buffer.from(signature, "hex")
  return received.length === expected.length && timingSafeEqual(received, expected)
}
