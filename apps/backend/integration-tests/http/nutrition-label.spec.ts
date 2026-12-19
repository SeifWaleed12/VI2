import { existsSync } from "fs"
import { dirname, join } from "path"
import sharp from "sharp"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { createUsersWorkflow } from "@medusajs/medusa/core-flows"

const medusaDist = dirname(require.resolve("@medusajs/medusa"))
// eslint-disable-next-line @typescript-eslint/no-require-imports
const createSuperAdminRole = require(join(medusaDist, "migration-scripts", "create-super-admin-role")).default

jest.setTimeout(240 * 1000)

const password = "test-password-123"
const photo = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#ffffff" } }).png().toBuffer().then((bytes) => bytes.toString("base64"))
// The local file provider keeps uploads under static/, by file id.
const stored = (fileId: string) => existsSync(join(process.cwd(), "static", fileId))

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    describe("nutrition facts label: /admin/products/:id/nutrition-label", () => {
      let admin: { headers: { authorization: string }, validateStatus: () => boolean }
      let productId: string

      const metadata = async () => {
        const { data: [product] } = await getContainer().resolve(ContainerRegistrationKeys.QUERY)
          .graph({ entity: "product", fields: ["metadata"], filters: { id: productId } })
        return (product.metadata ?? {}) as Record<string, string>
      }
      const upload = async (content: string) => api.post(`/admin/products/${productId}/nutrition-label`, { content }, admin)

      beforeEach(async () => {
        const container = getContainer()
        const { result: [user] } = await createUsersWorkflow(container).run({ input: { users: [{ email: "admin@test.dev" }] } })
        const auth = container.resolve(Modules.AUTH)
        const { authIdentity } = await auth.register("emailpass", { body: { email: "admin@test.dev", password } })
        await auth.updateAuthIdentities({ id: authIdentity!.id, app_metadata: { user_id: user.id } })
        await createSuperAdminRole({ container })
        const { data } = await api.post("/auth/user/emailpass", { email: "admin@test.dev", password })
        admin = { headers: { authorization: `Bearer ${data.token}` }, validateStatus: () => true }
        const created = await api.post("/admin/products", { title: "Label test", metadata: { flavor_note: "kept" }, options: [{ title: "Size", values: ["One"] }] }, admin)
        productId = created.data.product.id
      })

      it("stores the label as WebP, replaces it, then removes it, deleting each old file", async () => {
        const first = await upload(await photo(800, 1000))
        expect(first.status).toBe(200)
        expect(first.data.nutrition_label.url).toMatch(/nutrition\/.*nutrition-label-label-test.*\.webp$/)
        const firstMeta = await metadata()
        expect(firstMeta).toEqual(expect.objectContaining({ flavor_note: "kept", nutrition_label_url: first.data.nutrition_label.url }))
        expect(stored(firstMeta.nutrition_label_file_id)).toBe(true)

        const second = await upload(await photo(900, 900))
        expect(second.status).toBe(200)
        const secondMeta = await metadata()
        expect(secondMeta.nutrition_label_url).toBe(second.data.nutrition_label.url)
        expect(stored(firstMeta.nutrition_label_file_id)).toBe(false)
        expect(stored(secondMeta.nutrition_label_file_id)).toBe(true)

        const removed = await api.delete(`/admin/products/${productId}/nutrition-label`, admin)
        expect(removed.status).toBe(200)
        const removedMeta = await metadata()
        expect(removedMeta.flavor_note).toBe("kept")
        expect(removedMeta.nutrition_label_url || undefined).toBeUndefined()
        expect(stored(secondMeta.nutrition_label_file_id)).toBe(false)
      })

      it("refuses a file that is not an image and a label too small to read", async () => {
        const notImage = await upload(Buffer.from("<svg onload=alert(1)>").toString("base64"))
        expect(notImage.status).toBe(400)
        const small = await upload(await photo(300, 400))
        expect(small.status).toBe(400)
        expect(small.data.message).toMatch(/600 px/)
        expect((await metadata()).nutrition_label_url).toBeUndefined()
      })

      it("returns 404 for a product that does not exist", async () => {
        productId = "prod_missing"
        expect((await upload(await photo(800, 800))).status).toBe(404)
      })
    })
  },
})
