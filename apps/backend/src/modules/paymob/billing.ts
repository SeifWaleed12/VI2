import { MedusaError } from "@medusajs/framework/utils"
import type { BillingData } from "./client"

type Cart = {
  email?: string | null
  shipping_address?: {
    first_name?: string | null
    last_name?: string | null
    phone?: string | null
    address_1?: string | null
    city?: string | null
  } | null
}

const MAX_NAME = 50

// Paymob refuses a payment without a name, email and phone.
export function billingDataFrom(cart: Cart): BillingData {
  const address = cart.shipping_address
  const email = cart.email?.trim()
  const firstName = address?.first_name?.trim()
  const phone = address?.phone?.trim()
  if (!email || !firstName || !phone) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Add your email, name, phone and address before paying.")
  }
  return {
    first_name: firstName.slice(0, MAX_NAME),
    // Paymob requires a last name; shoppers may give one name only.
    last_name: (address?.last_name?.trim() || "NA").slice(0, MAX_NAME),
    email,
    phone_number: phone,
    street: address?.address_1?.trim() || "NA",
    city: address?.city?.trim() || "NA",
    country: "EG",
  }
}
