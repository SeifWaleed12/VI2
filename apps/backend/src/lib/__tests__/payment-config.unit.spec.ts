import { paymentModules, paymobOptions } from "../payment-config"

const env = {
  PAYMOB_SECRET_KEY: " secret ", PAYMOB_PUBLIC_KEY: "public", PAYMOB_API_KEY: "api", PAYMOB_HMAC_SECRET: "hmac", PAYMOB_CARD_INTEGRATION_ID: "158",
  MEDUSA_BACKEND_URL: "https://api.example.com/", STOREFRONT_URL: "https://example.com",
}

it("is off without Paymob settings and on with all of them", () => {
  expect(paymentModules({})).toEqual([])
  expect(paymentModules(env)[0].options.providers[0]).toEqual({
    resolve: "./src/modules/paymob",
    id: "paymob",
    options: {
      secretKey: "secret", publicKey: "public", apiKey: "api", hmacSecret: "hmac", cardIntegrationId: 158,
      notificationUrl: "https://api.example.com/hooks/payment/paymob_paymob",
      redirectionUrl: "https://example.com/checkout",
    },
  })
})

it("refuses a partial or wrong setup", () => {
  expect(() => paymobOptions({ ...env, PAYMOB_HMAC_SECRET: "" })).toThrow("Set all of PAYMOB_SECRET_KEY")
  expect(() => paymobOptions({ ...env, PAYMOB_CARD_INTEGRATION_ID: "card" })).toThrow("numeric")
  expect(() => paymobOptions({ ...env, STOREFRONT_URL: "" })).toThrow("STOREFRONT_URL")
  expect(() => paymobOptions({ ...env, NODE_ENV: "production", MEDUSA_BACKEND_URL: "http://api.example.com" })).toThrow("https://")
})
