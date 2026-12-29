import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { dirname, join, resolve } from "node:path"
import type { ExecArgs, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules, toHandle } from "@medusajs/framework/utils"
import { createProductOptionsWorkflow } from "@medusajs/medusa/core-flows"
import { type CatalogProduct, imagesOf, parseCsv, planCatalog, type PhotoListProduct } from "../lib/catalog-import"
import { databaseTarget } from "../lib/database-target"
import { EGYPT_STORE } from "../lib/egypt-store"
import { fileModules } from "../lib/file-config"
import { createBrandWorkflow } from "../workflows/brand"
import { importCatalogProductWorkflow } from "../workflows/import-catalog-product"
import photoList from "./product-photos.json"

// Loads the real catalog into a new store: brands, products, variants, prices,
// opening stock, photos and nutrition labels. The sheet is updated.xlsx saved as
// "CSV UTF-8", in the folder that also holds the photo folders:
//   npx medusa exec ./src/scripts/import-catalog.ts "<folder>/vi2-catalog.csv"        (dry run)
//   npx medusa exec ./src/scripts/import-catalog.ts "<folder>/vi2-catalog.csv" apply
// It only creates. A product whose handle exists is skipped, so running it again
// finishes an interrupted import and never overwrites changes made in Admin.

const invalid = (message: string) => new MedusaError(MedusaError.Types.INVALID_DATA, message)
const queryOf = (container: MedusaContainer) => container.resolve(ContainerRegistrationKeys.QUERY)
const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

type Brand = { id: string, name: string, status: string }
type SharedOption = { id: string, title: string }

async function readStore(container: MedusaContainer) {
  const query = queryOf(container)
  const [products, variants, categories, tags, brands, options, locations] = await Promise.all([
    query.graph({ entity: "product", fields: ["handle"] }),
    query.graph({ entity: "product_variant", fields: ["sku"] }),
    query.graph({ entity: "product_category", fields: ["id", "name"] }),
    query.graph({ entity: "product_tag", fields: ["value"] }),
    query.graph({ entity: "brand", fields: ["id", "name", "status"] }),
    container.resolve(Modules.PRODUCT).listProductOptions({ is_exclusive: false }, { select: ["id", "title"], take: 1000 }),
    query.graph({ entity: "stock_location", fields: ["id"], filters: { name: EGYPT_STORE.warehouse.name } }),
  ])
  return {
    handles: new Set(products.data.map((product) => product.handle)),
    skus: new Set(variants.data.map((variant) => variant.sku)),
    categories: categories.data as { id: string, name: string }[],
    tags: new Set(tags.data.map((tag) => tag.value)),
    brands: brands.data as Brand[],
    options: options as SharedOption[],
    locationIds: locations.data.map((location) => location.id as string),
  }
}
type Store = Awaited<ReturnType<typeof readStore>>

// What stops these products from being created in this store.
function storeProblems(products: CatalogProduct[], store: Store, root: string) {
  const distinct = (values: (string | undefined)[]) => [...new Set(values.filter((value) => value !== undefined))]
  const files = distinct(products.flatMap((product) => { const { photos, labels } = imagesOf(product); return [...photos, ...labels.flatMap((label) => label.files)] }))
  return [
    ...(store.locationIds.length === 1 ? [] : [`The store needs exactly one "${EGYPT_STORE.warehouse.name}". Run setup-egypt-store.ts first.`]),
    ...distinct(products.map((product) => product.category)).filter((name) => store.categories.filter((category) => category.name === name).length !== 1)
      .map((name) => `Category "${name}" is not in the store exactly once. Run setup-wellness-catalog.ts first.`),
    ...distinct(products.map((product) => product.health_goal)).filter((goal) => !store.tags.has(goal))
      .map((goal) => `Health goal "${goal}" is not in the store. Run setup-health-goal-tags.ts first.`),
    ...distinct(products.map((product) => product.brand)).filter((name) => store.brands.some((brand) => sameName(brand.name, name) && brand.status !== "active"))
      .map((name) => `Brand "${name}" is not active`),
    ...products.flatMap((product) => product.variants).filter((variant) => store.skus.has(variant.sku)).map((variant) => `SKU ${variant.sku} already belongs to another product`),
    ...files.filter((path) => !existsSync(join(root, path))).map((path) => `Photo not found: ${path}`),
  ]
}

async function ensureBrands(container: MedusaContainer, names: string[], existing: Brand[]) {
  const ids: Record<string, string> = {}
  for (const name of names) {
    const found = existing.find((brand) => sameName(brand.name, name))
    ids[name] = found?.id ?? (await createBrandWorkflow(container).run({ input: { name, slug: toHandle(name), description: null, logo: null, country: null, status: "active" } })).result.id
  }
  return ids
}

// The products add their own values to these shared options.
async function ensureOptions(container: MedusaContainer, products: CatalogProduct[], existing: SharedOption[]) {
  const ids: Record<string, string> = {}
  const variants = products.flatMap((product) => product.variants)
  for (const title of new Set(variants.flatMap((variant) => Object.keys(variant.options)))) {
    const found = existing.find((option) => option.title === title)
    const firstValue = variants.find((variant) => variant.options[title])!.options[title]
    ids[title] = found?.id ?? (await createProductOptionsWorkflow(container).run({ input: { product_options: [{ title, values: [firstValue], is_exclusive: false }] } })).result[0].id
  }
  return ids
}

export default async function importCatalog({ container, args }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const sheet = args.find((arg) => arg.toLowerCase().endsWith(".csv"))
  if (!sheet) throw invalid("Give the path of the catalog sheet, saved from Excel as CSV UTF-8")
  const apply = args.includes("apply")
  const bucket = fileModules().length ? process.env.S3_BUCKET : undefined
  // Printed first, so the operator can stop before anything is written.
  logger.info(`Database: ${JSON.stringify(databaseTarget(container.resolve(ContainerRegistrationKeys.CONFIG_MODULE).projectConfig.databaseUrl))}`)
  logger.info(`Photos go to: ${bucket ? `bucket ${bucket}` : "this computer's disk"}`)

  const root = dirname(resolve(sheet))
  const plan = planCatalog(parseCsv(await readFile(sheet, "utf8")), photoList as PhotoListProduct[])
  const store = await readStore(container)
  const products = plan.products.filter((product) => !store.handles.has(product.handle))
  const problems = [...plan.problems, ...storeProblems(products, store, root)]
  for (const warning of plan.warnings) logger.warn(warning)
  for (const problem of problems) logger.error(problem)
  logger.info(`${plan.products.length} products in the sheet: ${products.length} to create with ${products.flatMap((product) => product.variants).length} variants, ${plan.products.length - products.length} already in the store. ${plan.warnings.length} warnings, ${problems.length} problems.`)
  if (problems.length) throw invalid(`Fix the ${problems.length} problems above. Nothing was changed.`)
  if (!apply) return logger.info('Dry run: nothing was changed. Add "apply" to import.')
  // A live store must not point to photos on the operator's own computer.
  if (!bucket && !args.includes("local-files")) throw invalid('The S3_* settings are not set, so photos would stay on this computer. Set them, or add "local-files" for a local test store.')

  const brandIds = await ensureBrands(container, [...new Set(products.map((product) => product.brand))], store.brands)
  const optionIds = await ensureOptions(container, products, store.options)
  for (const [index, product] of products.entries()) {
    await importCatalogProductWorkflow(container).run({
      input: {
        product, root,
        brand_id: brandIds[product.brand],
        category_id: store.categories.find((category) => category.name === product.category)!.id,
        option_ids: optionIds,
        location_id: store.locationIds[0],
      },
    })
    logger.info(`${index + 1}/${products.length} ${product.handle}`)
  }
  logger.info(`Imported ${products.length} products. Restart the backend so search and sorting pick them up.`)
}
