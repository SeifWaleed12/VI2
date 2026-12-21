import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import ProductBrandLink from "../links/product-brand"
import { allowedProductIds } from "../lib/product-id-filter"
import { requestPath } from "../lib/request-path"
import { adminProductFilterSchema } from "./validators"

// Matches no product: Medusa then answers an empty page with count 0.
const NO_PRODUCT = "prod_none"
// shortcut: reads up to 10000 rows per lookup, add paging when the catalog grows past that.
const TAKE = { take: 10000, skip: 0 }

// Medusa's admin product list has no brand or stock filter and refuses unknown
// query fields. The Products page's filter bar (admin/widgets/product-filters-widget.tsx)
// sends `brand_id` and `stock`; this turns them into the product IDs Medusa
// already filters by, so search, paging, the other filters and the total count stay native.
// "In stock" means some variant can be bought: stocked minus reserved above 0 in
// any location, or its stock is not tracked, or it allows backorders.
export async function filterAdminProducts(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  if (req.method !== "GET" || requestPath(req) !== "/admin/products" || (req.query.brand_id === undefined && req.query.stock === undefined)) return next()
  const parsed = adminProductFilterSchema.safeParse({ brand_id: req.query.brand_id, stock: req.query.stock })
  if (!parsed.success) throw new MedusaError(MedusaError.Types.INVALID_DATA, "The brand or stock filter is not valid.")
  delete req.query.brand_id
  delete req.query.stock
  const { brand_id, stock } = parsed.data
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const brand = brand_id
    ? (await query.graph({ entity: ProductBrandLink.entryPoint, fields: ["product_id"], filters: { brand_id }, pagination: TAKE })).data.map((link: { product_id: string }) => link.product_id)
    : undefined
  let inStock: string[] | undefined
  let all: string[] | undefined
  if (stock) {
    const { data: levels } = await query.graph({ entity: "inventory_level", fields: ["inventory_item_id", "stocked_quantity", "reserved_quantity"], pagination: TAKE })
    const stocked = new Set(levels.filter((level: { stocked_quantity: number, reserved_quantity: number }) => level.stocked_quantity - level.reserved_quantity > 0).map((level: { inventory_item_id: string }) => level.inventory_item_id))
    const { data } = await query.graph({ entity: "product_variant", fields: ["product_id", "manage_inventory", "allow_backorder", "inventory_items.inventory_item_id"], pagination: TAKE })
    const variants = data as unknown as { product_id: string | null, manage_inventory?: boolean, allow_backorder?: boolean, inventory_items?: { inventory_item_id: string }[] }[]
    const buyable = (variant: (typeof variants)[number]) => variant.manage_inventory === false || variant.allow_backorder === true
      || !!variant.inventory_items?.some((item) => stocked.has(item.inventory_item_id))
    inStock = variants.flatMap((variant) => variant.product_id && buyable(variant) ? [variant.product_id] : [])
    if (stock === "out_of_stock") all = (await query.graph({ entity: "product", fields: ["id"], pagination: TAKE })).data.map((product: { id: string }) => product.id)
  }

  const requested = req.query.id === undefined ? undefined : [req.query.id].flat().map(String)
  const ids = allowedProductIds({ requested, brand, inStock, stock, all })
  if (ids) {
    const limit = ids.length ? ids : [NO_PRODUCT]
    req.query.id = limit
    // Medusa may already have built its filter from the original query by now.
    if (req.filterableFields) req.filterableFields.id = limit
  }
  return next()
}
