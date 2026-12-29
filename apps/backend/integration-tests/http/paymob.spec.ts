import { createHmac } from "node:crypto"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createProductsWorkflow, refundPaymentWorkflow, updateRegionsWorkflow } from "@medusajs/medusa/core-flows"
import { reconcilePaymobPayments } from "../../src/jobs/reconcile-paymob-payments"
import { removeAbandonedCarts } from "../../src/jobs/remove-abandoned-carts"
import { signedText } from "../../src/modules/paymob/transaction"
import { setupEgyptStore } from "../../src/scripts/setup-egypt-store"

jest.setTimeout(240 * 1000)

const HMAC_SECRET = "test-hmac"
const INTEGRATION_ID = 158
// Read by medusa-config.ts when the test server starts. No request leaves this
// process: Paymob is replaced below.
Object.assign(process.env, {
  PAYMOB_SECRET_KEY: "test-secret", PAYMOB_PUBLIC_KEY: "test-public", PAYMOB_API_KEY: "test-api", PAYMOB_HMAC_SECRET: HMAC_SECRET,
  PAYMOB_CARD_INTEGRATION_ID: String(INTEGRATION_ID), MEDUSA_BACKEND_URL: "http://localhost:9000", STOREFRONT_URL: "http://localhost:3000",
})

const PROVIDER = "pp_paymob_paymob"
const cairo = { first_name: "Sara", last_name: "Ali", address_1: "Tahrir Square", city: "Cairo", country_code: "eg", phone: "01000000000" }

type Transaction = ReturnType<typeof transactionOf>
const transactionOf = (id: number, order: { id: number, merchant_order_id: string }, amount_cents: number, success: boolean) => ({
  id, order, amount_cents, success, currency: "EGP", created_at: "2026-12-29T10:00:00", error_occured: false, has_parent_transaction: false,
  integration_id: INTEGRATION_ID, is_3d_secure: true, is_auth: false, is_capture: false, is_refunded: false, is_standalone_payment: true,
  is_voided: false, owner: 1, pending: false, refunded_amount_cents: 0, source_data: { pan: "2346", sub_type: "MasterCard", type: "card" },
})

// Stands in for Paymob: remembers intentions, payments and refunds.
function fakePaymob() {
  let nextId = 1000
  const intentions: { orderId: number, body: any }[] = []
  const transactions: Transaction[] = []
  const answer = (body: object, status = 200) => new Response(JSON.stringify(body), { status })
  jest.spyOn(global, "fetch").mockImplementation(async (input, init) => {
    const { pathname, host } = new URL(String(input))
    if (host !== "accept.paymob.com") throw new Error(`Unexpected request to ${host}`)
    const body = init?.body ? JSON.parse(String(init.body)) : {}
    if (pathname === "/v1/intention/") {
      const orderId = nextId++
      intentions.push({ orderId, body })
      return answer({ client_secret: `cs_${orderId}`, intention_order_id: orderId }, 201)
    }
    if (pathname === "/api/auth/tokens") return answer({ token: "login" })
    if (pathname === "/api/ecommerce/orders/transaction_inquiry") {
      const found = transactions.filter((t) => String(t.order.id) === body.order_id).at(-1)
      return found ? answer(found) : answer({ detail: "Not found" }, 404)
    }
    if (pathname === "/api/acceptance/void_refund/refund") {
      const paid = transactions.find((t) => t.id === body.transaction_id)!
      if (paid.refunded_amount_cents + body.amount_cents > paid.amount_cents) return answer({ message: "too much" }, 400)
      paid.refunded_amount_cents += body.amount_cents
      paid.is_refunded = true
      return answer({ success: true, is_refund: true })
    }
    const paid = transactions.find((t) => pathname === `/api/acceptance/transactions/${t.id}`)
    return paid ? answer(paid) : answer({}, 404)
  })
  return {
    intentions,
    pay(orderId: number, success = true) {
      const { body } = intentions.find((i) => i.orderId === orderId)!
      const transaction = transactionOf(nextId++, { id: orderId, merchant_order_id: body.special_reference }, body.amount, success)
      transactions.push(transaction)
      return transaction
    },
  }
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    describe("Paymob card payments", () => {
      let paymob: ReturnType<typeof fakePaymob>
      let publishableKey: string
      let regionId: string
      let variantId: string
      let inventoryItemId: string
      let locationId: string

      const store = (token?: string) => ({
        headers: { "x-publishable-api-key": publishableKey, ...(token ? { authorization: `Bearer ${token}` } : {}) },
        validateStatus: () => true,
      })
      const query = () => getContainer().resolve(ContainerRegistrationKeys.QUERY)

      beforeEach(async () => {
        paymob = fakePaymob()
        const container = getContainer()
        await setupEgyptStore(container)
        const { data: [settings] } = await query().graph({ entity: "store", fields: ["default_region_id", "default_location_id", "default_sales_channel_id"] })
        regionId = settings.default_region_id as string
        locationId = settings.default_location_id as string
        await updateRegionsWorkflow(container).run({ input: { selector: { id: regionId }, update: { payment_providers: ["pp_system_default", PROVIDER] } } })
        const { data: [key] } = await query().graph({ entity: "api_key", fields: ["token"], filters: { type: "publishable" } })
        publishableKey = key.token as string
        const { data: [profile] } = await query().graph({ entity: "shipping_profile", fields: ["id"], filters: { type: "default" } })
        const { result: [product] } = await createProductsWorkflow(container).run({
          input: { products: [{ title: "Whey", status: "published", shipping_profile_id: profile.id, sales_channels: [{ id: settings.default_sales_channel_id as string }], options: [{ title: "Size", values: ["1kg"] }], variants: [{ title: "1kg", sku: "WHEY-1KG", options: { Size: "1kg" }, manage_inventory: true, prices: [{ amount: 1500.5, currency_code: "egp" }] }] }] },
        })
        variantId = product.variants[0].id
        const { data: [variant] } = await query().graph({ entity: "variant", fields: ["inventory_items.inventory_item_id"], filters: { id: variantId } })
        inventoryItemId = (variant.inventory_items as { inventory_item_id: string }[])[0].inventory_item_id
        await container.resolve(Modules.INVENTORY).createInventoryLevels([{ inventory_item_id: inventoryItemId, location_id: locationId, stocked_quantity: 5 }])
      })
      afterEach(() => jest.restoreAllMocks())

      async function readyCart(token?: string) {
        const { data: { cart } } = await api.post("/store/carts", { region_id: regionId }, store())
        await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: variantId, quantity: 1 }, store())
        await api.post(`/store/carts/${cart.id}`, { email: "sara@test.dev", shipping_address: cairo, billing_address: cairo }, store())
        const { data: { shipping_options } } = await api.get(`/store/shipping-options?cart_id=${cart.id}`, store())
        await api.post(`/store/carts/${cart.id}/shipping-methods`, { option_id: shipping_options[0].id }, store())
        const { data: { payment_collection } } = await api.post("/store/payment-collections", { cart_id: cart.id }, store(token))
        return { cartId: cart.id as string, collectionId: payment_collection.id as string }
      }
      async function startPayment(collectionId: string, token?: string, data?: object) {
        const response = await api.post(`/store/payment-collections/${collectionId}/payment-sessions`, { provider_id: PROVIDER, ...(data ? { data } : {}) }, store(token))
        expect(response.status).toBe(200)
        return response.data.payment_collection.payment_sessions[0] as { id: string, data: Record<string, any> }
      }
      const complete = (cartId: string) => api.post(`/store/carts/${cartId}/complete`, {}, store())
      const callback = (transaction: Transaction, hmac = createHmac("sha512", HMAC_SECRET).update(signedText(transaction)).digest("hex")) =>
        api.post(`/hooks/payment/paymob_paymob?hmac=${hmac}`, { type: "TRANSACTION", obj: transaction }, { validateStatus: () => true })
      const setStock = (stocked_quantity: number) => getContainer().resolve(Modules.INVENTORY).updateInventoryLevels([{ inventory_item_id: inventoryItemId, location_id: locationId, stocked_quantity }])

      type Order = { id: string, customer_id: string, payment_status: string, total: number, summary: { paid_total: unknown }, payment_collections: { payments: { id: string, captures: unknown[] }[] }[] }
      async function orderOf(cartId: string) {
        const { data: [link] } = await query().graph({ entity: "order_cart", fields: ["order_id"], filters: { cart_id: cartId } })
        if (!link) return undefined
        const { data: [order] } = await query().graph({ entity: "order", fields: ["id", "customer_id", "total", "summary.*", "payment_collections.payments.id", "payment_collections.payments.captures.id"], filters: { id: link.order_id } })
        return order as unknown as Order
      }
      // Medusa handles a callback 5 seconds after it arrives.
      async function until(condition: () => unknown) {
        for (let i = 0; i < 100; i++) {
          if (await condition()) return
          await new Promise((resolve) => setTimeout(resolve, 200))
        }
        throw new Error("Timed out")
      }

      it("charges the server's total and gives the browser only the payment link", async () => {
        const { collectionId } = await readyCart()
        const session = await startPayment(collectionId, undefined, { transaction_id: 1, amount_cents: 1, billing_data: { email: "other@test.dev" } })
        expect(paymob.intentions[0].body).toEqual({
          amount: 157050, currency: "EGP", payment_methods: [INTEGRATION_ID], special_reference: session.id, expiration: 3600,
          billing_data: { first_name: "Sara", last_name: "Ali", email: "sara@test.dev", phone_number: "01000000000", street: "Tahrir Square", city: "Cairo", country: "EG" },
          notification_url: "http://localhost:9000/hooks/payment/paymob_paymob", redirection_url: "http://localhost:3000/checkout",
        })
        const { orderId } = paymob.intentions[0]
        expect(session.data).toEqual({ order_id: orderId, amount_cents: 157050, currency: "EGP", checkout_url: `https://eg.checkout.paymob.com/?publicKey=test-public&clientSecret=cs_${orderId}` })
      })

      it("places no order before the payment succeeds, also after a declined card", async () => {
        const { cartId, collectionId } = await readyCart()
        const { data } = await startPayment(collectionId)
        const early = await complete(cartId)
        expect([early.status, early.data.type, early.data.error?.type]).toEqual([200, "cart", "payment_requires_more_error"])
        paymob.pay(data.order_id, false)
        const declined = await complete(cartId)
        expect([declined.status, declined.data.type, declined.data.error?.type]).toEqual([200, "cart", "payment_authorization_error"])
        // The same page still accepts another card.
        paymob.pay(data.order_id)
        expect((await complete(cartId)).data.type).toBe("order")
      })

      it("places one paid order when the shopper returns and callbacks repeat, and refunds part of it", async () => {
        const { cartId, collectionId } = await readyCart()
        const { data } = await startPayment(collectionId)
        const paid = paymob.pay(data.order_id)
        const completed = await complete(cartId)
        expect(completed.data.type).toBe("order")
        expect((await callback(paid)).status).toBe(200)
        await callback(paid)
        await new Promise((resolve) => setTimeout(resolve, 7000))
        const order = (await orderOf(cartId))!
        expect(order.id).toBe(completed.data.order.id)
        expect(Number(order.summary.paid_total)).toBe(1570.5)
        const [payment] = order.payment_collections[0].payments
        expect(payment.captures).toHaveLength(1)
        expect(paid.refunded_amount_cents).toBe(0)

        await refundPaymentWorkflow(getContainer()).run({ input: { payment_id: payment.id, amount: 100.25 } })
        expect(paid.refunded_amount_cents).toBe(10025)
      })

      it("places a signed-in customer's order from the callback alone", async () => {
        const { data: { token } } = await api.post("/store/auth/register", { email: "member@test.dev", password: "long-enough-1", first_name: "Mona", last_name: "Adel" }, store())
          .then(async (registered) => {
            expect(registered.status).toBeLessThan(300)
            return api.post("/auth/customer/emailpass", { email: "member@test.dev", password: "long-enough-1" }, store())
          })
        const { data: { customer } } = await api.get("/store/customers/me", store(token))
        const { cartId, collectionId } = await readyCart(token)
        const { data } = await startPayment(collectionId, token)
        await callback(paymob.pay(data.order_id))
        await until(() => orderOf(cartId))
        expect((await orderOf(cartId))!.customer_id).toBe(customer.id)
      })

      it("ignores a callback with a wrong signature", async () => {
        const { cartId, collectionId } = await readyCart()
        const { data } = await startPayment(collectionId)
        await callback(paymob.pay(data.order_id), "00")
        await new Promise((resolve) => setTimeout(resolve, 7000))
        expect(await orderOf(cartId)).toBeUndefined()
      })

      it("refunds a payment whose items sold out, and does not treat it as paid afterwards", async () => {
        const { cartId, collectionId } = await readyCart()
        const { data } = await startPayment(collectionId)
        await setStock(0)
        const paid = paymob.pay(data.order_id)
        await callback(paid)
        await until(() => paid.refunded_amount_cents)
        expect(paid.refunded_amount_cents).toBe(157050)
        await new Promise((resolve) => setTimeout(resolve, 1000))
        await setStock(5)
        const retried = await complete(cartId)
        expect(retried.data.type).toBe("cart")
        expect(await orderOf(cartId)).toBeUndefined()
        // Paying again works.
        const again = await startPayment(collectionId)
        paymob.pay(again.data.order_id)
        expect((await complete(cartId)).data.type).toBe("order")
      })

      it("refunds a payment made on the old page after the cart changed, but never another one", async () => {
        const { cartId, collectionId } = await readyCart()
        const old = await startPayment(collectionId)
        await api.post(`/store/carts/${cartId}/line-items`, { variant_id: variantId, quantity: 1 }, store())
        const current = await startPayment(collectionId)
        const paidOld = paymob.pay(old.data.order_id)
        const paidCurrent = paymob.pay(current.data.order_id)
        await callback(paidOld)
        // Our reference is not signed: a changed one must not refund a good payment.
        await callback({ ...paidCurrent, order: { ...paidCurrent.order, merchant_order_id: "payses_unknown" } })
        await until(() => paidOld.refunded_amount_cents)
        await new Promise((resolve) => setTimeout(resolve, 3000))
        expect(paidOld.refunded_amount_cents).toBe(157050)
        expect(paidCurrent.refunded_amount_cents).toBe(0)
      })

      it("recovers a payment whose callback was lost, and keeps a paid cart from the cleanup", async () => {
        const { cartId, collectionId } = await readyCart()
        const { data } = await startPayment(collectionId)
        const unpaid = await readyCart()
        await startPayment(unpaid.collectionId)
        paymob.pay(data.order_id)
        const soon = Date.now() + 15 * 60 * 1000
        expect(await reconcilePaymobPayments(getContainer(), Date.now())).toBe(0)
        expect(await reconcilePaymobPayments(getContainer(), soon)).toBe(1)
        expect(await orderOf(cartId)).toBeDefined()
        expect(await orderOf(unpaid.cartId)).toBeUndefined()
        expect(await reconcilePaymobPayments(getContainer(), soon)).toBe(0)

        const payments = getContainer().resolve(Modules.PAYMENT)
        const nextMonth = new Date(Date.now() + 31 * 24 * 60 * 60 * 1000)
        await payments.updatePaymentCollections(unpaid.collectionId, { captured_amount: 10 } as never)
        expect(await removeAbandonedCarts(getContainer(), nextMonth)).toBe(0)
        await payments.updatePaymentCollections(unpaid.collectionId, { refunded_amount: 10 } as never)
        expect(await removeAbandonedCarts(getContainer(), nextMonth)).toBe(1)
      })
    })
  },
})
