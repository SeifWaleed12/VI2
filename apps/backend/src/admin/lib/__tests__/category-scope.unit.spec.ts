import { categoryRows, categoryScope, type CategoryNode } from "../category-scope"

const c = (id: string, parent: string | null, rank: number | null = 0): CategoryNode => ({ id, name: id.toUpperCase(), parent_category_id: parent, rank })
const tree = [c("a", null, 1), c("a1", "a", 1), c("a2", "a", 0), c("a2x", "a2"), c("b", null, 0)]

describe("categoryScope", () => {
  it("returns the category with every descendant", () => {
    expect(categoryScope(tree, "a").sort()).toEqual(["a", "a1", "a2", "a2x"])
    expect(categoryScope(tree, "a2")).toEqual(["a2", "a2x"])
  })
  it("returns just a leaf", () => {
    expect(categoryScope(tree, "b")).toEqual(["b"])
  })
})

describe("categoryRows", () => {
  it("lists parents before children by rank, with their depth", () => {
    expect(categoryRows(tree).map(({ category, depth }) => `${depth}:${category.id}`)).toEqual(["0:b", "0:a", "1:a2", "2:a2x", "1:a1"])
  })
})
