import { z } from "@medusajs/framework/zod"
import { HEALTH_GOAL_TAGS } from "../lib/health-goals"
import { passwordProblem } from "../lib/password-policy"

const text = z.string().trim().min(1).max(255)
export const registrationSchema = z.object({
  email: z.string().trim().pipe(z.email().max(254)).transform((value) => value.toLowerCase()),
  password: z.string().refine((value) => passwordProblem(value) === null && value.trim().length > 0),
  first_name: text.max(100),
  last_name: text.max(100),
  phone: z.string().trim().max(32).optional(),
}).strict()

export const brandSchema = z.object({
  name: text,
  slug: text.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  description: z.string().max(5000).nullable().optional(),
  country: z.string().trim().max(100).nullable().optional(),
  status: z.enum(["active", "inactive"]).optional(),
}).strict()

// A logo arrives as base64 file content; its type and size are checked on the
// decoded bytes (lib/brand-logo.ts), not on anything the browser claims.
export const brandLogoSchema = z.object({
  content: z.string().min(1).max(1_500_000).regex(/^[A-Za-z0-9+/]+=*$/),
}).strict()

// A 10 MB photo is about 13.4 MB as base64.
export const nutritionLabelSchema = z.object({
  content: z.string().min(1).max(14_000_000).regex(/^[A-Za-z0-9+/]+=*$/),
}).strict()

// The new password's rule is checked by changePassword, which reports the reason.
export const emailChangeSchema = z.object({
  email: z.string().trim().pipe(z.email().max(254)).transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(1024),
})

export const changePasswordSchema = z.object({
  current_password: z.string().min(1).max(1024),
  new_password: z.string().max(1024),
}).strict()

// Mirrors Medusa's own reservation body, but the order line is required: it is
// the only kind of reservation a manager may create.
export const allocationSchema = z.object({
  line_item_id: z.string().min(1),
  inventory_item_id: z.string().min(1),
  location_id: z.string().min(1),
  quantity: z.number(),
  description: z.string().nullish(),
  metadata: z.record(z.string(), z.unknown()).nullish(),
}).strict()

// The number's format is not decided, so it is only trimmed and length-checked.
export const productEdaSchema = z.object({
  registration_number: text.max(100),
  is_approved: z.boolean(),
}).strict()

// The "New product (Vi2)" admin page. Stock fields (inventory items, quantities,
// manage_inventory, allow_backorder) are not accepted: stock starts at 0 and
// is set in Medusa's stock pages.
// Messages are shown next to the field the issue's path names.
const required = (message: string) => z.string({ error: message }).trim().min(1, message)
export const newProductSchema = z.object({
  title: required("Enter a title").max(255),
  subtitle: text.optional(),
  handle: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes").max(255).optional(),
  description: z.string().trim().max(5000).optional(),
  category_ids: z.array(z.string().min(1), { error: "Choose at least one category" }).min(1, "Choose at least one category").max(50),
  status: z.enum(["draft", "published"]),
  weight: z.number().finite().positive("Weight must be more than 0").optional(),
  discountable: z.boolean(),
  brand_id: z.string({ error: "Choose a brand" }).min(1, "Choose a brand"),
  eda: productEdaSchema.optional(),
  // Health goal tag values (lib/health-goals.ts); the storefront filters by them.
  health_goals: z.array(z.string().refine((goal) => HEALTH_GOAL_TAGS.includes(goal), "Choose health goals from the list")).max(HEALTH_GOAL_TAGS.length).optional(),
  images: z.array(z.url().refine((url) => ["https:", "http:"].includes(new URL(url).protocol))).max(20).optional(),
  // Shared options only (Products > Options). new_values are added to the
  // shared option when the product is saved, so every product can use them.
  // No options means a product without variants: it gets one default variant.
  options: z.array(z.object({
    id: z.string().min(1),
    value_ids: z.array(z.string().min(1)).max(100),
    new_values: z.array(text).max(50).optional(),
  }).strict().refine((option) => option.value_ids.length + (option.new_values?.length ?? 0) > 0, "Choose at least one value"))
    .max(10),
  variants: z.array(z.object({
    options: z.record(z.string(), text),
    title: text.optional(),
    sku: required("Enter a SKU").max(100),
    barcode: text.max(100).optional(),
    price: z.number({ error: "Enter a price" }).finite().positive("Price must be more than 0").max(1_000_000, "Price must be 1,000,000 EGP or less"),
  }).strict()).min(1, "Keep at least one variant").max(100),
}).strict().superRefine((product, ctx) => {
  if (new Set(product.options.map((option) => option.id)).size < product.options.length) {
    ctx.addIssue({ code: "custom", path: ["options"], message: "Each option can be added once" })
  }
  if (!product.options.length && product.variants.length > 1) {
    ctx.addIssue({ code: "custom", path: ["variants"], message: "A product without variants has one variant" })
  }
  const seen = new Set<string>()
  product.variants.forEach((variant, index) => {
    if (seen.has(variant.sku)) ctx.addIssue({ code: "custom", path: ["variants", index, "sku"], message: `SKU ${variant.sku} is used twice in this form` })
    seen.add(variant.sku)
  })
})

const searchIds = z.union([z.string(), z.array(z.string())]).transform(value => [value].flat())
  .pipe(z.array(z.string().regex(/^[A-Za-z0-9_-]{1,128}$/)).max(50))
export const catalogSchema = z.object({
  q: z.string().trim().max(100).optional(),
  offset: z.coerce.number().int().min(0).max(10000).default(0),
  category_id: searchIds.optional(), brand_id: searchIds.optional(), tag_id: searchIds.optional(),
  region_id: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/),
  sort: z.enum(["default", "price_asc", "price_desc", "in_stock", "newest"]).default("default"),
  deals: z.enum(["true", "false"]).transform(value => value === "true").default(false),
  limit: z.coerce.number().int().min(1).max(24).default(24),
}).strict()

// Fresh hydration is limited to one explicit page; it cannot browse or filter the catalog.
export const catalogProductsSchema = z.object({
  id: searchIds.refine(ids => ids.length >= 1 && ids.length <= 24),
  region_id: z.string().regex(/^[A-Za-z0-9_-]{1,128}$/),
  fields: z.string().max(3000).optional(),
  limit: z.coerce.number().int().min(1).max(24).default(24),
  offset: z.coerce.number().int().min(0).max(0).default(0),
}).strict()

// Extra filters for Medusa's own Products list (api/admin-product-filters.ts):
// it has no brand or stock filter.
export const adminProductFilterSchema = z.object({
  brand_id: searchIds.optional(),
  stock: z.enum(["in_stock", "out_of_stock"]).optional(),
}).strict()
