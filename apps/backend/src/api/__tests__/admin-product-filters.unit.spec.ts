import { filterAdminProducts } from "../admin-product-filters"
// The real link needs Medusa modules loaded; only its entry point name is read.
jest.mock("../../links/product-brand", () => ({ __esModule: true, default: { entryPoint: "product_brand" } }))
import { adminProductFilterSchema } from "../validators"

describe("admin product list brand and stock filters", () => {
  it("accepts one or several brands and a stock state", () => {
    expect(adminProductFilterSchema.parse({ brand_id: "brand_1", stock: "out_of_stock" })).toEqual({ brand_id: ["brand_1"], stock: "out_of_stock" })
    expect(adminProductFilterSchema.parse({ brand_id: ["a", "b"] })).toEqual({ brand_id: ["a", "b"] })
  })
  it.each([
    ["an unknown stock state", { stock: "low" }],
    ["a malformed brand id", { brand_id: "x y" }],
    ["an unknown field", { sort: "price" }],
  ])("refuses %s", (_name, query) => {
    expect(adminProductFilterSchema.safeParse(query).success).toBe(false)
  })
})

describe("filterAdminProducts stock rule", () => {
  // p1 has stock on hand, p2 none, p3 is not tracked, p4 allows backorders.
  const graph = jest.fn(async ({ entity }: { entity: string }) => ({
    data: {
      inventory_level: [{ inventory_item_id: "i1", stocked_quantity: 3, reserved_quantity: 1 }, { inventory_item_id: "i2", stocked_quantity: 2, reserved_quantity: 2 }],
      product_variant: [
        { product_id: "p1", manage_inventory: true, allow_backorder: false, inventory_items: [{ inventory_item_id: "i1" }] },
        { product_id: "p2", manage_inventory: true, allow_backorder: false, inventory_items: [{ inventory_item_id: "i2" }] },
        { product_id: "p3", manage_inventory: false, allow_backorder: false, inventory_items: [] },
        { product_id: "p4", manage_inventory: true, allow_backorder: true, inventory_items: [] },
      ],
      product: [{ id: "p1" }, { id: "p2" }, { id: "p3" }, { id: "p4" }],
    }[entity],
  }))
  const run = async (stock: string) => {
    const req = { method: "GET", path: "/admin/products", originalUrl: "/admin/products", url: "/admin/products", query: { stock } as Record<string, unknown>, scope: { resolve: () => ({ graph }) } }
    await filterAdminProducts(req as never, {} as never, jest.fn())
    return [req.query.id].flat()
  }

  it("counts untracked and backorder variants as in stock", async () => {
    expect((await run("in_stock")).sort()).toEqual(["p1", "p3", "p4"])
    expect(await run("out_of_stock")).toEqual(["p2"])
  })
})
