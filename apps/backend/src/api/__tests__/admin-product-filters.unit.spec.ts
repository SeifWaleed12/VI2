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
