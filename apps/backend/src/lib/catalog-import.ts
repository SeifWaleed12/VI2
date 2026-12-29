import { z } from "@medusajs/framework/zod"
import { HEALTH_GOAL_TAGS } from "./health-goals"

// Turns the catalog sheet (saved as CSV) and the photo list into the products
// to create. Pure: src/scripts/import-catalog.ts reads the files and the store.

type PhotoFile = string | { file: string, dir?: string }
type LabelFile = { file: string, dir?: string, second_file?: string, background?: string }
// One entry of src/scripts/product-photos.json (format: docs/reviews/product-photos.md).
export type PhotoListProduct = {
  handle: string
  folder: string
  gallery: PhotoFile[]
  nutrition_label?: LabelFile | null
  // Empty for a product with a single variant, which uses the product's own photos.
  variants: { sku: string, photo?: PhotoFile | null, nutrition_label?: LabelFile | null, note?: string }[]
}

// Paths are relative to the folder that holds the sheet. A label split over two
// photos has two files, joined left to right.
export type CatalogLabel = { files: string[], background?: string }
export type CatalogVariant = {
  title: string
  description?: string
  sku: string
  price: number
  stock: number
  options: Record<string, string>
  photo?: string
  label?: CatalogLabel
}
export type CatalogProduct = {
  handle: string
  title: string
  description: string
  brand: string
  category: string
  health_goal?: string
  status: "draft" | "published"
  photos: string[]
  label?: CatalogLabel
  variants: CatalogVariant[]
}
export type CatalogPlan = { products: CatalogProduct[], problems: string[], warnings: string[] }

const DEFAULT_PHOTO_DIR = "myairbridge-oQoa3BRLzRt"

const COLUMNS = {
  handle: "Product Handle", title: "Product Title", description: "Product Description", brand: "Brand", category: "Category",
  health_goal: "Health Goal", status: "Status", variant_title: "Variant Title", variant_description: "Variant Description",
  sku: "Variant SKU", price: "Variant Price EGP", stock: "Stock Quantity",
  option_1_name: "Variant Option 1 Name", option_1_value: "Variant Option 1 Value",
  option_2_name: "Variant Option 2 Name", option_2_value: "Variant Option 2 Value",
} as const
type Column = keyof typeof COLUMNS
// Repeated on each of a product's rows, so they must agree.
const PRODUCT_COLUMNS = ["title", "description", "brand", "category", "health_goal", "status", "option_1_name", "option_2_name"] as const

const filled = z.string().min(1, "is empty")
const optional = z.string().transform((value) => value || undefined)
const rowSchema = z.object({
  handle: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "needs lowercase letters, numbers and dashes"),
  title: filled, description: filled, brand: filled, category: filled,
  health_goal: optional.refine((goal) => !goal || HEALTH_GOAL_TAGS.includes(goal), `is not one of ${HEALTH_GOAL_TAGS.join(", ")}`),
  status: z.enum(["draft", "published"], "must be draft or published"),
  variant_title: filled, variant_description: optional, sku: filled,
  price: z.string().regex(/^\d+(\.\d{1,2})?$/, "must be a plain number").transform(Number).refine((price) => price > 0 && price <= 1_000_000, "must be between 1 and 1,000,000"),
  stock: z.string().regex(/^\d+$/, "must be a whole number").transform(Number),
  option_1_name: optional, option_1_value: optional, option_2_name: optional, option_2_value: optional,
})
type Row = z.output<typeof rowSchema>

// Excel separates with ";" instead of "," where the comma is the decimal mark,
// so the header decides.
export function parseCsv(text: string): string[][] {
  const source = text.replace(/^\uFEFF/, "")
  const header = source.split(/\r?\n/, 1)[0]
  const separator = header.includes(";") && !header.includes(",") ? ";" : ","
  const rows: string[][] = [[]]
  let cell = ""
  let quoted = false
  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (quoted) {
      if (char !== '"') cell += char
      else if (source[i + 1] === '"') { cell += '"'; i++ }
      else quoted = false
    } else if (char === '"') quoted = true
    else if (char === separator || char === "\n") {
      rows[rows.length - 1].push(cell.trim())
      cell = ""
      if (char === "\n") rows.push([])
    } else cell += char
  }
  rows[rows.length - 1].push(cell.trim())
  return rows
}

function readRows(table: string[][], problems: string[]) {
  const [header = [], ...lines] = table
  const missing = Object.values(COLUMNS).filter((name) => !header.includes(name))
  if (missing.length) {
    problems.push(`The sheet has no column named ${missing.join(", ")}`)
    return []
  }
  return lines.flatMap((cells, index) => {
    if (cells.every((cell) => !cell)) return []
    const raw = Object.fromEntries(Object.entries(COLUMNS).map(([key, name]) => [key, cells[header.indexOf(name)] ?? ""]))
    const parsed = rowSchema.safeParse(raw)
    if (parsed.success) return [{ ...parsed.data, line: index + 2 }]
    for (const issue of parsed.error.issues) {
      problems.push(`Row ${index + 2} (${raw.handle}, ${raw.variant_title}): ${COLUMNS[issue.path[0] as Column]} ${issue.message}`)
    }
    return []
  })
}

function optionsOf(row: Row) {
  const pairs = [[row.option_1_name, row.option_1_value], [row.option_2_name, row.option_2_value]]
  return Object.fromEntries(pairs.filter(([name]) => name).map(([name, value]) => [name, value ?? ""])) as Record<string, string>
}

const repeated = (values: string[]) => [...new Set(values.filter((value, index) => values.indexOf(value) !== index))]

// Every problem is reported at once, so the sheet can be fixed in one pass. A
// warning does not stop the import: the photo is missing or not the exact one.
export function planCatalog(table: string[][], photoList: PhotoListProduct[]): CatalogPlan {
  const problems: string[] = []
  const warnings: string[] = []
  const rows = readRows(table, problems)
  for (const sku of repeated(rows.map((row) => row.sku.toLowerCase()))) problems.push(`SKU ${sku.toUpperCase()} is used more than once`)

  const products = [...new Set(rows.map((row) => row.handle))].map((handle): CatalogProduct => {
    const own = rows.filter((row) => row.handle === handle)
    const [first] = own
    for (const column of PRODUCT_COLUMNS) {
      const other = own.find((row) => row[column] !== first[column])
      if (other) problems.push(`Row ${other.line} (${handle}): ${COLUMNS[column]} differs from row ${first.line}`)
    }
    const combinations = own.map((row) => Object.values(optionsOf(row)).join(" / "))
    if (own.some((row) => { const values = Object.values(optionsOf(row)); return !values.length || values.includes("") })) problems.push(`${handle}: every row needs an option name and value`)
    for (const combination of repeated(combinations.map((name) => name.toLowerCase()))) problems.push(`${handle}: "${combination}" is listed more than once`)

    const listed = photoList.find((entry) => entry.handle === handle)
    const path = (file: PhotoFile) => typeof file === "string"
      ? `${DEFAULT_PHOTO_DIR}/${listed!.folder}/${file}`
      : `${file.dir ?? `${DEFAULT_PHOTO_DIR}/${listed!.folder}`}/${file.file}`
    const label = (entry: LabelFile | null | undefined): CatalogLabel | undefined => entry
      ? { files: [path(entry), ...(entry.second_file ? [path({ ...entry, file: entry.second_file })] : [])], background: entry.background }
      : undefined
    if (!listed?.gallery.length) warnings.push(`${handle}: no photo`)

    return {
      handle, title: first.title, description: first.description, brand: first.brand, category: first.category,
      health_goal: first.health_goal, status: first.status,
      photos: listed?.gallery.map(path) ?? [],
      label: label(listed?.nutrition_label),
      variants: own.map((row) => {
        const entry = listed?.variants.find((variant) => variant.sku === row.sku)
        if (listed?.variants.length && !entry?.photo) warnings.push(`${row.sku} (${handle}, ${row.variant_title}): no photo of its own`)
        else if (entry?.note) warnings.push(`${row.sku} (${handle}, ${row.variant_title}): ${entry.note}`)
        return {
          title: row.variant_title, description: row.variant_description, sku: row.sku, price: row.price, stock: row.stock,
          options: optionsOf(row),
          photo: entry?.photo ? path(entry.photo) : undefined,
          label: label(entry?.nutrition_label),
        }
      }),
    }
  })

  const skus = new Set(rows.map((row) => row.sku))
  for (const entry of photoList) {
    if (!products.some((product) => product.handle === entry.handle)) warnings.push(`${entry.handle}: in the photo list but not in the sheet`)
    else for (const { sku } of entry.variants) if (!skus.has(sku)) warnings.push(`${sku}: in the photo list but not in the sheet`)
  }
  return { products, problems, warnings }
}

// A file used by several variants is stored once: its path, or for a label also
// its background, names it.
export const labelKey = (label: CatalogLabel) => [...label.files, label.background ?? ""].join("|")

export function imagesOf(product: CatalogProduct): { photos: string[], labels: CatalogLabel[] } {
  const labels = [product.label, ...product.variants.map((variant) => variant.label)].filter((label) => label !== undefined)
  return {
    photos: [...new Set([...product.photos, ...product.variants.flatMap((variant) => variant.photo ?? [])])],
    labels: [...new Map(labels.map((label) => [labelKey(label), label])).values()],
  }
}
