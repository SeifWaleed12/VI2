import { MedusaError } from "@medusajs/framework/utils"

const REQUIRED = ["PAYMOB_SECRET_KEY", "PAYMOB_PUBLIC_KEY", "PAYMOB_API_KEY", "PAYMOB_HMAC_SECRET", "PAYMOB_CARD_INTEGRATION_ID"] as const

export type PaymobOptions = {
  secretKey: string
  publicKey: string
  apiKey: string
  hmacSecret: string
  cardIntegrationId: number
  // Where Paymob reports a payment, and where it sends the shopper afterwards.
  notificationUrl: string
  redirectionUrl: string
}

// "paymob" twice: the provider's own identifier, then its id in the list below.
export const PAYMOB_WEBHOOK_PROVIDER = "paymob_paymob"
export const PAYMOB_PROVIDER_ID = `pp_${PAYMOB_WEBHOOK_PROVIDER}`

function publicUrl(name: "MEDUSA_BACKEND_URL" | "STOREFRONT_URL", env: NodeJS.ProcessEnv) {
  const value = env[name]?.trim().replace(/\/+$/, "")
  if (!value || (env.NODE_ENV === "production" && !value.startsWith("https://"))) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `Paymob needs ${name}${env.NODE_ENV === "production" ? " as an https:// address" : ""}.`)
  }
  return value
}

export function paymobOptions(env: NodeJS.ProcessEnv = process.env): PaymobOptions | undefined {
  const values = REQUIRED.map((name) => env[name]?.trim())
  if (!values.some(Boolean)) return undefined
  if (!values.every(Boolean)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `Set all of ${REQUIRED.join(", ")}, or none.`)
  }
  const [secretKey, publicKey, apiKey, hmacSecret, integrationId] = values as string[]
  // Paymob refuses the id when it is sent as text.
  if (!/^\d+$/.test(integrationId)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "PAYMOB_CARD_INTEGRATION_ID must be the numeric integration ID.")
  }
  return {
    secretKey, publicKey, apiKey, hmacSecret,
    cardIntegrationId: Number(integrationId),
    notificationUrl: `${publicUrl("MEDUSA_BACKEND_URL", env)}/hooks/payment/${PAYMOB_WEBHOOK_PROVIDER}`,
    redirectionUrl: `${publicUrl("STOREFRONT_URL", env)}/checkout`,
  }
}

// Card payments through Paymob (released by the owner 2026-12-29), on once all
// PAYMOB_* variables are set. Medusa always adds its own system provider.
export function paymentModules(env: NodeJS.ProcessEnv = process.env) {
  const options = paymobOptions(env)
  if (!options) return []
  return [{
    resolve: "@medusajs/medusa/payment",
    options: { providers: [{ resolve: "./src/modules/paymob", id: "paymob", options }] },
  }]
}
