import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Button, Select, Text } from "@medusajs/ui"
import { useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { useSearchParams } from "react-router-dom"
import { CategoryCombobox } from "../routes/products-new/category-combobox"
import { categoryScope, type CategoryNode } from "../lib/category-scope"
import { getAll, getJson } from "../lib/get-json"

const ALL = "all"
const KEYS = ["brand_id", "stock", "category_root"] as const
const STOCK = [{ value: "in_stock", label: "In stock" }, { value: "out_of_stock", label: "Out of stock" }]

// Medusa's list reads brand/stock from nowhere, so its request gets them from
// this page's address (the server turns them into product IDs: api/admin-product-filters.ts).
// Installed once; it only touches the product list request.
const FLAG = "__vi2ProductFilterFetch"
function sendFiltersWithProductList() {
  const w = window as unknown as Record<string, unknown>
  if (w[FLAG]) return
  w[FLAG] = true
  const original = window.fetch.bind(window)
  window.fetch = (input, init) => {
    const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url
    const url = new URL(href, window.location.origin)
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase()
    const here = new URLSearchParams(window.location.search)
    if (method !== "GET" || url.pathname !== "/admin/products" || !(here.has("brand_id") || here.has("stock"))) return original(input, init)
    for (const key of ["brand_id", "stock"]) if (here.has(key)) url.searchParams.set(key, here.get(key)!)
    return original(input instanceof Request ? new Request(url, input) : url.toString(), init)
  }
}
// At load, before the Products page's loader fetches the list for a filtered address.
sendFiltersWithProductList()

const Filter = ({ label, value, onChange, children }: { label: string, value: string, onChange: (value: string) => void, children: React.ReactNode }) => (
  <div className="flex min-w-[11rem] flex-1 flex-col gap-y-1">
    <Text size="small" leading="compact" className="text-ui-fg-subtle">{label}</Text>
    <Select size="small" value={value} onValueChange={onChange}>
      <Select.Trigger><Select.Value /></Select.Trigger>
      <Select.Content>{children}</Select.Content>
    </Select>
  </div>
)

// Brand, category and stock filters above Medusa's own product list (which keeps
// its search, status, tag and other filters). Category uses the list's own
// category_id; it is sent with all subcategories, the way the storefront does.
const ProductFiltersWidget = () => {
  const queryClient = useQueryClient()
  const [params, setParams] = useSearchParams()
  const [brands, setBrands] = useState<{ id: string, name: string }[]>([])
  const [categories, setCategories] = useState<CategoryNode[]>([])

  useEffect(() => {
    // Medusa's list cache key has no brand/stock, so a filtered address opened
    // directly could show a cached unfiltered list: reload it once.
    const here = new URLSearchParams(window.location.search)
    if (here.has("brand_id") || here.has("stock")) queryClient.invalidateQueries({ queryKey: ["products", "list"] })
    getJson("/admin/brands").then((body) => setBrands(body.brands ?? [])).catch(() => undefined)
    getAll<CategoryNode>("/admin/product-categories?limit=200&fields=id,name,parent_category_id,rank", "product_categories").then(setCategories).catch(() => undefined)
  }, [])

  const brand = params.get("brand_id") ?? ALL
  const stock = params.get("stock") ?? ALL
  const chosenCategories = params.get("category_root")?.split(",").filter(Boolean) ?? []

  // One change: set or clear the choice, go back to page 1, and have Medusa's list reload.
  const choose = (key: (typeof KEYS)[number], value: string) => {
    const next = new URLSearchParams(params)
    if (value === ALL) next.delete(key); else next.set(key, value)
    next.delete("offset")
    setParams(next, { replace: true })
    queryClient.invalidateQueries({ queryKey: ["products", "list"] })
  }
  // Several categories may be chosen; each is sent with all its subcategories.
  const chooseCategories = (ids: string[]) => {
    const next = new URLSearchParams(params)
    if (!ids.length) { next.delete("category_root"); next.delete("category_id") } else {
      next.set("category_root", ids.join(","))
      next.set("category_id", [...new Set(ids.flatMap((id) => categoryScope(categories, id)))].join(","))
    }
    next.delete("offset")
    setParams(next, { replace: true })
    queryClient.invalidateQueries({ queryKey: ["products", "list"] })
  }
  const clear = () => {
    const next = new URLSearchParams(params)
    for (const key of [...KEYS, "category_id", "offset"]) next.delete(key)
    setParams(next, { replace: true })
    queryClient.invalidateQueries({ queryKey: ["products", "list"] })
  }

  return (
    // Medusa lists this zone's widgets after the table in a flex column; order puts the bar on top.
    <div style={{ order: -1 }} className="bg-ui-bg-base shadow-elevation-card-rest flex flex-wrap items-end gap-3 rounded-lg px-6 py-4">
      <Filter label="Brand" value={brand} onChange={(value) => choose("brand_id", value)}>
        <Select.Item value={ALL}>All brands</Select.Item>
        {brands.map((item) => <Select.Item key={item.id} value={item.id}>{item.name}</Select.Item>)}
      </Filter>
      <div className="flex min-w-[11rem] flex-1 flex-col gap-y-1">
        <Text size="small" leading="compact" className="text-ui-fg-subtle">Category</Text>
        <CategoryCombobox id="product-filter-categories" categories={categories} value={chosenCategories} onChange={chooseCategories} />
      </div>
      <Filter label="Stock" value={stock} onChange={(value) => choose("stock", value)}>
        <Select.Item value={ALL}>All stock</Select.Item>
        {STOCK.map((item) => <Select.Item key={item.value} value={item.value}>{item.label}</Select.Item>)}
      </Filter>
      {(brand !== ALL || stock !== ALL || chosenCategories.length > 0) && <Button size="small" variant="transparent" onClick={clear}>Clear</Button>}
    </div>
  )
}

export const config = defineWidgetConfig({
  zone: "product.list.before",
})

export default ProductFiltersWidget
