jest.mock("@medusajs/medusa/core-flows", () => ({ updateProductsWorkflow: jest.fn() }))

import sharp from "sharp"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { DELETE, POST } from "../admin/products/[id]/nutrition-label/route"

const run = jest.fn()
;(updateProductsWorkflow as unknown as jest.Mock).mockReturnValue({ run })

async function request(variants: object[] = []) {
  const content = (await sharp({ create: { width: 800, height: 1000, channels: 3, background: "#ffffff" } }).png().toBuffer()).toString("base64")
  const files = { createFiles: jest.fn().mockResolvedValue({ id: "nutrition/new.webp", url: "https://cdn.test/new.webp" }), deleteFiles: jest.fn() }
  const services: Record<string, unknown> = {
    [ContainerRegistrationKeys.QUERY]: { graph: jest.fn().mockResolvedValue({ data: [{ id: "prod_1", handle: "whey", metadata: { flavor_note: "kept", nutrition_label_url: "https://cdn.test/old.webp", nutrition_label_file_id: "nutrition/old.webp" }, variants }] }) },
    [Modules.FILE]: files,
    [ContainerRegistrationKeys.LOGGER]: { warn: jest.fn(), error: jest.fn() },
  }
  const req = { body: { content }, params: { id: "prod_1" }, scope: { resolve: (key: string) => services[key] } }
  const res = { json: jest.fn(), status: jest.fn().mockReturnThis() }
  return { req, res, files }
}

describe("POST /admin/products/:id/nutrition-label", () => {
  beforeEach(() => run.mockReset())

  it("sends only the label keys, then deletes the old file", async () => {
    run.mockResolvedValue({})
    const { req, res, files } = await request()
    await POST(req as never, res as never)
    expect(run.mock.calls[0][0].input.update.metadata).toEqual({ nutrition_label_url: "https://cdn.test/new.webp", nutrition_label_file_id: "nutrition/new.webp" })
    expect(files.deleteFiles).toHaveBeenCalledWith("nutrition/old.webp")
    expect(res.json).toHaveBeenCalledWith({ nutrition_label: { url: "https://cdn.test/new.webp" } })
  })

  it("keeps the old file while a flavor still shows it, on replace and on remove", async () => {
    run.mockResolvedValue({})
    const { req, res, files } = await request([{ metadata: null }, { metadata: { nutrition_label_url: "https://cdn.test/old.webp" } }])
    await POST(req as never, res as never)
    await DELETE(req as never, res as never)
    expect(run).toHaveBeenCalledTimes(2)
    expect(files.deleteFiles).not.toHaveBeenCalled()
  })

  it("deletes the new file and keeps the old one when the product does not save", async () => {
    run.mockRejectedValue(new Error("database down"))
    const { req, res, files } = await request()
    await expect(POST(req as never, res as never)).rejects.toThrow("database down")
    expect(files.deleteFiles).toHaveBeenCalledTimes(1)
    expect(files.deleteFiles).toHaveBeenCalledWith("nutrition/new.webp")
  })
})
