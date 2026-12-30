import { bostaOptions, fulfillmentModules } from "../bosta-config"

it("is off without a key, and keeps the manual provider when on", () => {
  expect(fulfillmentModules({})).toEqual([])
  expect(fulfillmentModules({ BOSTA_API_KEY: " key ", BOSTA_WEBHOOK_SECRET: "secret" })[0].options.providers).toEqual([
    { resolve: "@medusajs/medusa/fulfillment-manual", id: "manual" },
    { resolve: "./src/modules/bosta", id: "bosta", options: { apiKey: "key", webhookSecret: "secret" } },
  ])
})

it("needs the webhook secret in production, and never the secret alone", () => {
  expect(bostaOptions({ BOSTA_API_KEY: "key" })).toEqual({ apiKey: "key", webhookSecret: undefined })
  expect(() => bostaOptions({ BOSTA_API_KEY: "key", NODE_ENV: "production" })).toThrow("BOSTA_WEBHOOK_SECRET is required")
  expect(() => bostaOptions({ BOSTA_WEBHOOK_SECRET: "secret" })).toThrow("without BOSTA_API_KEY")
})
