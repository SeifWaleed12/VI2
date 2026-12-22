import { allowedProductIds } from "../product-id-filter"

const all = ["p1", "p2", "p3", "p4"]
const inStock = ["p1", "p3"]

describe("allowedProductIds", () => {
  it("does not limit anything without a filter", () => {
    expect(allowedProductIds({})).toBeUndefined()
  })
  it("limits to a brand's products", () => {
    expect(allowedProductIds({ brand: ["p2", "p3"] })).toEqual(["p2", "p3"])
    expect(allowedProductIds({ brand: [] })).toEqual([])
  })
  it("limits to products in stock, or to the rest", () => {
    expect(allowedProductIds({ stock: "in_stock", inStock })).toEqual(["p1", "p3"])
    expect(allowedProductIds({ stock: "out_of_stock", inStock, all })).toEqual(["p2", "p4"])
  })
  it("treats no stocked products as everything being out of stock", () => {
    expect(allowedProductIds({ stock: "in_stock", inStock: [] })).toEqual([])
    expect(allowedProductIds({ stock: "out_of_stock", inStock: [], all })).toEqual(all)
  })
  it("combines brand and stock", () => {
    expect(allowedProductIds({ brand: ["p2", "p3"], stock: "in_stock", inStock, all })).toEqual(["p3"])
    expect(allowedProductIds({ brand: ["p2", "p3"], stock: "out_of_stock", inStock, all })).toEqual(["p2"])
  })
  it("narrows an id filter already in the request", () => {
    expect(allowedProductIds({ requested: ["p1", "p2"], brand: ["p2", "p3"] })).toEqual(["p2"])
    expect(allowedProductIds({ requested: ["p1", "p2"], stock: "out_of_stock", inStock, all })).toEqual(["p2"])
  })
})
