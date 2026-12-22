export type CategoryNode = { id: string, name: string, parent_category_id: string | null, rank: number | null }

// Medusa matches only the category IDs it is given, so choosing a category must
// also send its subcategories (the storefront does the same).
export function categoryScope(categories: CategoryNode[], id: string): string[] {
  const ids = [id]
  for (let i = 0; i < ids.length; i++) for (const c of categories) if (c.parent_category_id === ids[i] && !ids.includes(c.id)) ids.push(c.id)
  return ids
}

// The tree as one flat list, parents first, with the depth to indent by.
export function categoryRows(categories: CategoryNode[]): { category: CategoryNode, depth: number }[] {
  const byRank = (a: CategoryNode, b: CategoryNode) => (a.rank ?? Number.MAX_VALUE) - (b.rank ?? Number.MAX_VALUE) || a.name.localeCompare(b.name)
  const walk = (parent: string | null, depth: number): { category: CategoryNode, depth: number }[] =>
    categories.filter((c) => c.parent_category_id === parent).sort(byRank).flatMap((category) => [{ category, depth }, ...walk(category.id, depth + 1)])
  return walk(null, 0)
}
