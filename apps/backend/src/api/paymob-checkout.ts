import type { AuthenticatedMedusaRequest, MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { PAYMOB_PROVIDER_ID } from "../lib/payment-config"
import { billingDataFrom } from "../modules/paymob/billing"
import { SIGNATURE_HEADER } from "../modules/paymob/service"
import { claimCartForSignedIn } from "./cart-access"

// Paymob signs a callback in the address (?hmac=), but Medusa hands providers
// only the body and headers.
export function passPaymobSignature(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  req.headers[SIGNATURE_HEADER] = typeof req.query.hmac === "string" ? req.query.hmac : ""
  return next()
}

// Runs before a Paymob session starts. The payer's details come from the cart,
// and whatever the browser sent as payment data is dropped. The order may be
// placed by Paymob's callback, which has no login, so the cart becomes the
// signed-in customer's now.
export async function preparePaymobSession(req: AuthenticatedMedusaRequest<{ provider_id?: unknown, data?: unknown, email?: unknown, cart_id?: unknown }>, _res: MedusaResponse, next: MedusaNextFunction) {
  if (req.body?.provider_id !== PAYMOB_PROVIDER_ID) return next()
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [collection] } = await query.graph({
    entity: "payment_collection",
    fields: ["cart.id", "cart.email", "cart.completed_at", "cart.shipping_address.*"],
    filters: { id: req.params.id },
  })
  const cart = (collection as { cart?: { id: string, completed_at?: unknown } & Parameters<typeof billingDataFrom>[0] } | undefined)?.cart
  if (!cart) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This payment has no cart.")
  if (cart.completed_at) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This cart is already an order.")
  req.body.data = { billing_data: billingDataFrom(cart) }
  await claimCartForSignedIn(req, cart.id)
  return next()
}
