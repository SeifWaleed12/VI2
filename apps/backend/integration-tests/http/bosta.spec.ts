import { dirname, join } from "path"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createProductsWorkflow, createShippingOptionsWorkflow, createUsersWorkflow } from "@medusajs/medusa/core-flows"
import { BOSTA_PROVIDER_ID } from "../../src/lib/bosta-config"
import setupCatalogManager from "../../src/scripts/setup-catalog-manager"
import { setupEgyptStore } from "../../src/scripts/setup-egypt-store"

// Medusa's own migration script that creates Super Admin and assigns it to every
// existing user; the test database does not run migration scripts by itself.
// The package does not export that path, so it is loaded by file location.
const medusaDist = dirname(require.resolve("@medusajs/medusa"))
// eslint-disable-next-line @typescript-eslint/no-require-imports
const createSuperAdminRole = require(join(medusaDist, "migration-scripts", "create-super-admin-role")).default

jest.setTimeout(240 * 1000)

// Read by medusa-config.ts when the test server starts. No request leaves this
// process: Bosta is replaced below.
Object.assign(process.env, { BOSTA_API_KEY: "test-key", BOSTA_WEBHOOK_SECRET: "test-secret" })

const password = "long-enough-1"
const TRACKING = "48089608"
const PDF = Buffer.from("%PDF-1.4 label")
const cairo = { first_name: "Sara", last_name: "Ali", address_1: "Tahrir Square", city: "Cairo", country_code: "eg", phone: "01000000000" }
const answer = (body: object, status = 200) => new Response(JSON.stringify(body), { status })

// Stands in for Bosta: one delivery, the address list and the label.
function fakeBosta() {
  const bosta = { state: 10, refuseCancel: false, labelDown: false, calls: [] as string[] }
  jest.spyOn(global, "fetch").mockImplementation(async (input, init) => {
    const { host, pathname } = new URL(String(input))
    if (host !== "app.bosta.co") throw new Error(`Unexpected request to ${host}`)
    const path = pathname.replace("/api/v2", "")
    bosta.calls.push(`${init?.method} ${path}`)
    if (path === "/cities/getAllDistricts") {
      return answer({ data: [{ cityName: "Cairo", districts: [{ districtId: "d_1", districtName: "Degla", districtOtherName: "دجلة", zoneName: "Maadi", zoneOtherName: "المعادي", dropOffAvailability: true }] }] })
    }
    if (new Headers(init?.headers).get("authorization") !== "test-key") return answer({}, 401)
    if (path === "/deliveries/mass-awb") return bosta.labelDown ? answer({}, 500) : answer({ success: true, data: PDF.toString("base64") })
    if (path === `/deliveries/business/${TRACKING}/terminate`) return bosta.refuseCancel ? answer({ message: "no" }, 400) : answer({ success: true })
    if (path === `/deliveries/business/${TRACKING}`) return answer({ data: { state: { code: bosta.state } } })
    return answer({}, 404)
  })
  return bosta
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    describe("Bosta deliveries", () => {
      type Session = { headers: { authorization: string }, validateStatus: () => boolean }
      let bosta: ReturnType<typeof fakeBosta>
      let admin: Session
      let manager: Session
      let publishableKey: string
      let regionId: string
      let variantId: string

      const query = () => getContainer().resolve(ContainerRegistrationKeys.QUERY)
      const store = () => ({ headers: { "x-publishable-api-key": publishableKey }, validateStatus: () => true })

      async function staff(email: string) {
        const { result: [user] } = await createUsersWorkflow(getContainer()).run({ input: { users: [{ email }] } })
        const auth = getContainer().resolve(Modules.AUTH)
        const { authIdentity } = await auth.register("emailpass", { body: { email, password } })
        await auth.updateAuthIdentities({ id: authIdentity!.id, app_metadata: { user_id: user.id } })
        return user.id
      }
      async function login(email: string): Promise<Session> {
        const { data } = await api.post("/auth/user/emailpass", { email, password })
        return { headers: { authorization: `Bearer ${data.token}` }, validateStatus: () => true }
      }

      beforeEach(async () => {
        bosta = fakeBosta()
        const container = getContainer()
        await setupEgyptStore(container)
        const { data: [settings] } = await query().graph({ entity: "store", fields: ["default_region_id", "default_location_id", "default_sales_channel_id"] })
        regionId = settings.default_region_id as string
        const { data: [key] } = await query().graph({ entity: "api_key", fields: ["token"], filters: { type: "publishable" } })
        publishableKey = key.token as string
        const { data: [profile] } = await query().graph({ entity: "shipping_profile", fields: ["id"], filters: { type: "default" } })
        const { result: [product] } = await createProductsWorkflow(container).run({
          input: { products: [{ title: "Whey", status: "published", shipping_profile_id: profile.id, sales_channels: [{ id: settings.default_sales_channel_id as string }], options: [{ title: "Size", values: ["1kg"] }], variants: [{ title: "1kg", sku: "WHEY-1KG", options: { Size: "1kg" }, manage_inventory: false, prices: [{ amount: 1500, currency_code: "egp" }] }] }] },
        })
        variantId = product.variants[0].id

        const adminId = await staff("admin@test.dev")
        await createSuperAdminRole({ container })
        await setupCatalogManager({ container, args: [adminId] } as never)
        const [role] = await container.resolve(Modules.RBAC).listRbacRoles({ name: "Catalog Manager" })
        const managerId = await staff("manager@test.dev")
        await container.resolve(ContainerRegistrationKeys.LINK).create({ [Modules.USER]: { user_id: managerId }, [Modules.RBAC]: { rbac_role_id: role.id } })
        admin = await login("admin@test.dev")
        manager = await login("manager@test.dev")
      })
      afterEach(() => jest.restoreAllMocks())

      async function placeOrder(option?: string) {
        const { data: { cart } } = await api.post("/store/carts", { region_id: regionId }, store())
        await api.post(`/store/carts/${cart.id}/line-items`, { variant_id: variantId, quantity: 1 }, store())
        await api.post(`/store/carts/${cart.id}`, { email: "sara@test.dev", shipping_address: { ...cairo, metadata: { district_id: "d_1" } }, billing_address: cairo }, store())
        const { data: { shipping_options } } = await api.get(`/store/shipping-options?cart_id=${cart.id}`, store())
        await api.post(`/store/carts/${cart.id}/shipping-methods`, { option_id: option ?? shipping_options[0].id }, store())
        const { data: { payment_collection } } = await api.post("/store/payment-collections", { cart_id: cart.id }, store())
        await api.post(`/store/payment-collections/${payment_collection.id}/payment-sessions`, { provider_id: "pp_system_default" }, store())
        const { data } = await api.post(`/store/carts/${cart.id}/complete`, {}, store())
        expect(data.type).toBe("order")
        return data.order as { id: string, items: { id: string }[], shipping_address: { metadata: unknown } }
      }
      const fulfill = (order: { id: string, items: { id: string }[] }, labels?: object[]) =>
        api.post(`/admin/orders/${order.id}/fulfillments`, { items: order.items.map(({ id }) => ({ id, quantity: 1 })), ...(labels ? { labels } : {}) }, admin)

      // Sending orders to Bosta is not built yet, so a parcel handed to Bosta is
      // made from a manual fulfillment given Bosta's provider and tracking number.
      async function parcel() {
        const order = await placeOrder()
        expect((await fulfill(order)).status).toBe(200)
        const { data: [{ fulfillments }] } = await query().graph({ entity: "order", fields: ["fulfillments.id"], filters: { id: order.id } })
        const id = (fulfillments as { id: string }[])[0].id
        await getContainer().resolve(Modules.FULFILLMENT).updateFulfillment(id, {
          data: { tracking_number: TRACKING },
          labels: [{ tracking_number: TRACKING, tracking_url: "https://bosta.test/track", label_url: "" }],
        })
        await getContainer().resolve(ContainerRegistrationKeys.PG_CONNECTION).raw("update fulfillment set provider_id = ? where id = ?", [BOSTA_PROVIDER_ID, id])
        return { orderId: order.id, id }
      }
      async function fulfillment(id: string) {
        const { data: [found] } = await query().graph({ entity: "fulfillment", fields: ["shipped_at", "delivered_at", "canceled_at", "data", "labels.tracking_number", "labels.tracking_url"], filters: { id } })
        return found as unknown as { shipped_at: Date | null, delivered_at: Date | null, canceled_at: Date | null, data: Record<string, unknown>, labels: object[] }
      }
      const report = (update: object, authorization = "test-secret") =>
        api.post("/hooks/bosta", { trackingNumber: Number(TRACKING), type: "SEND", numberOfAttempts: 0, ...update }, { headers: { authorization }, validateStatus: () => true })

      it("follows a parcel to delivery, once, whatever order the updates arrive in", async () => {
        const { orderId, id } = await parcel()
        expect((await report({ state: 20, timeStamp: 1000 })).status).toBe(200)
        expect(await fulfillment(id)).toEqual(expect.objectContaining({ shipped_at: null, data: expect.objectContaining({ tracking_number: TRACKING, state: 20 }) }))

        expect((await report({ state: 41, timeStamp: 3000 })).status).toBe(200)
        const shipped = await fulfillment(id)
        expect(shipped.shipped_at).toBeTruthy()
        expect(shipped.labels).toEqual([expect.objectContaining({ tracking_number: TRACKING, tracking_url: "https://bosta.test/track" })])

        // Late, repeated and simultaneous updates.
        await report({ state: 21, timeStamp: 2000 })
        expect((await fulfillment(id)).data.state).toBe(41)
        await report({ state: 47, timeStamp: 3500, exceptionReason: "Customer is not answering." })
        expect((await fulfillment(id)).data).toEqual(expect.objectContaining({ state: 47, exception_reason: "Customer is not answering." }))
        const results = await Promise.all([1, 2, 3].map(() => report({ state: 45, timeStamp: 4000 })))
        expect(results.map(({ status }) => status)).toEqual([200, 200, 200])
        const delivered = await fulfillment(id)
        expect(delivered.delivered_at).toBeTruthy()
        expect(delivered.data).toEqual(expect.objectContaining({ tracking_number: TRACKING, state: 45 }))
        expect(delivered.data.exception_reason).toBeUndefined()
        const { data: { order } } = await api.get(`/admin/orders/${orderId}?fields=fulfillment_status,items.detail.delivered_quantity`, admin)
        expect([order.fulfillment_status, order.items[0].detail.delivered_quantity]).toEqual(["delivered", 1])
      })

      it("marks a parcel shipped and delivered when the earlier updates were lost", async () => {
        const { id } = await parcel()
        expect((await report({ state: 45, timeStamp: 1000 })).status).toBe(200)
        const { shipped_at, delivered_at } = await fulfillment(id)
        expect([!!shipped_at, !!delivered_at]).toEqual([true, true])
      })

      it("does not move the order for a returning parcel", async () => {
        const { id } = await parcel()
        await report({ type: "RTO", state: 45, timeStamp: 1000 })
        const { shipped_at, delivered_at, data } = await fulfillment(id)
        expect([shipped_at, delivered_at, data.type]).toEqual([null, null, "RTO"])
      })

      it("accepts updates only from Bosta, and ignores parcels of other shops", async () => {
        const { id } = await parcel()
        for (const wrong of ["", "test-secre", "Bearer test-secret"]) expect((await report({ state: 45, timeStamp: 1000 }, wrong)).status).toBe(401)
        expect((await report({ state: "delivered", timeStamp: 1000 })).status).toBe(400)
        expect((await report({ trackingNumber: "1", state: 45, timeStamp: 1000 })).status).toBe(200)
        expect((await fulfillment(id)).delivered_at).toBeNull()
      })

      it("cancels at Bosta before canceling the fulfillment, and keeps it when Bosta refuses", async () => {
        const { orderId, id } = await parcel()
        const cancel = () => api.post(`/admin/orders/${orderId}/fulfillments/${id}/cancel`, {}, manager)
        Object.assign(bosta, { refuseCancel: true, state: 41 })
        const refused = await cancel()
        expect(refused.status).toBeGreaterThanOrEqual(400)
        expect((await fulfillment(id)).canceled_at).toBeNull()
        bosta.refuseCancel = false
        expect((await cancel()).status).toBe(200)
        expect((await fulfillment(id)).canceled_at).toBeTruthy()
        // A late update must not bring it back.
        expect((await report({ state: 45, timeStamp: 1000 })).status).toBe(200)
        expect((await fulfillment(id)).delivered_at).toBeNull()
      })

      it("gives staff the label as a PDF, and nobody else", async () => {
        const { id } = await parcel()
        const label = (session: object) => api.get(`/admin/fulfillments/${id}/bosta-label`, { ...session, responseType: "arraybuffer" })
        const printed = await label(manager)
        expect([printed.status, printed.headers["content-type"], printed.headers["cache-control"]]).toEqual([200, "application/pdf", "no-store"])
        expect(Buffer.from(printed.data)).toEqual(PDF)
        expect((await label({ validateStatus: () => true })).status).toBe(401)
        bosta.labelDown = true
        expect((await label(manager)).status).toBe(502)
        expect((await api.get("/admin/fulfillments/ful_unknown/bosta-label", manager)).status).toBe(404)
      })

      it("keeps the chosen district on the order", async () => {
        const { data } = await api.get("/store/delivery-areas?governorate=Cairo", store())
        expect(data.districts).toEqual([{ id: "d_1", name: "Degla - Maadi", name_ar: "دجلة - المعادي" }])
        expect((await api.get("/store/delivery-areas?governorate=Paris", store())).status).toBe(400)
        const order = await placeOrder()
        const { data: [saved] } = await query().graph({ entity: "order", fields: ["shipping_address.metadata"], filters: { id: order.id } })
        expect((saved.shipping_address as { metadata: unknown }).metadata).toEqual({ district_id: "d_1" })
      })

      it("refuses to fulfill through Bosta until sending orders is built", async () => {
        const container = getContainer()
        const { data: [location] } = await query().graph({ entity: "stock_location", fields: ["id", "fulfillment_sets.service_zones.id"] })
        await container.resolve(ContainerRegistrationKeys.LINK).create({ [Modules.STOCK_LOCATION]: { stock_location_id: location.id }, [Modules.FULFILLMENT]: { fulfillment_provider_id: BOSTA_PROVIDER_ID } })
        const { data: [profile] } = await query().graph({ entity: "shipping_profile", fields: ["id"], filters: { type: "default" } })
        const { result: [option] } = await createShippingOptionsWorkflow(container).run({
          input: [{
            name: "Bosta", price_type: "flat", provider_id: BOSTA_PROVIDER_ID, service_zone_id: (location.fulfillment_sets as { service_zones: { id: string }[] }[])[0].service_zones[0].id,
            shipping_profile_id: profile.id, type: { label: "Bosta", description: "Bosta", code: "bosta" }, prices: [{ currency_code: "egp", amount: 70 }],
            rules: [{ attribute: "enabled_in_store", value: "true", operator: "eq" }, { attribute: "is_return", value: "false", operator: "eq" }],
          }],
        })
        const refused = await fulfill(await placeOrder(option.id))
        expect([refused.status, refused.data.message]).toEqual([400, expect.stringContaining("not set up yet")])
      })
    })
  },
})
