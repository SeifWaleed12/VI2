import { MedusaError } from "@medusajs/framework/utils"

export type BostaOptions = {
  apiKey: string
  // The value Bosta sends in the Authorization header of every status update.
  webhookSecret?: string
}

// "bosta" twice: the provider's own identifier, then its id in the list below.
export const BOSTA_PROVIDER_ID = "bosta_bosta"

export function bostaOptions(env: NodeJS.ProcessEnv = process.env): BostaOptions | undefined {
  const apiKey = env.BOSTA_API_KEY?.trim()
  const webhookSecret = env.BOSTA_WEBHOOK_SECRET?.trim() || undefined
  if (!apiKey) {
    if (webhookSecret) throw new MedusaError(MedusaError.Types.INVALID_DATA, "BOSTA_WEBHOOK_SECRET is set without BOSTA_API_KEY.")
    return undefined
  }
  // Without it every status update is refused and orders never become delivered.
  if (!webhookSecret && env.NODE_ENV === "production") {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "BOSTA_WEBHOOK_SECRET is required in production when BOSTA_API_KEY is set.")
  }
  return { apiKey, webhookSecret }
}

// Delivery through Bosta, on once BOSTA_API_KEY is set. Listing the module
// replaces Medusa's default entry, so its manual provider is repeated here.
export function fulfillmentModules(env: NodeJS.ProcessEnv = process.env) {
  const options = bostaOptions(env)
  if (!options) return []
  return [{
    resolve: "@medusajs/medusa/fulfillment",
    options: {
      providers: [
        { resolve: "@medusajs/medusa/fulfillment-manual", id: "manual" },
        { resolve: "./src/modules/bosta", id: "bosta", options },
      ],
    },
  }]
}
