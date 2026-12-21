// Which products the admin list may show: the ones left after the request's own
// `id` filter, a brand's products and a stock state. undefined means no limit.
// `all` is needed only for "out_of_stock" without another limit.
export function allowedProductIds(input: { requested?: string[], brand?: string[], inStock?: string[], stock?: "in_stock" | "out_of_stock", all?: string[] }): string[] | undefined {
  let ids: string[] | undefined = input.requested
  if (input.brand) ids = ids ? ids.filter((id) => input.brand!.includes(id)) : input.brand
  if (input.stock === "in_stock") ids = (ids ?? input.inStock ?? []).filter((id) => (input.inStock ?? []).includes(id))
  if (input.stock === "out_of_stock") ids = (ids ?? input.all ?? []).filter((id) => !(input.inStock ?? []).includes(id))
  return ids ? [...new Set(ids)] : undefined
}
