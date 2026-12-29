import { randomUUID } from "node:crypto"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import type { FileDTO, MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { createStep, createWorkflow, StepResponse, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { createInventoryLevelsWorkflow, useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { type CatalogProduct, imagesOf, labelKey } from "../lib/catalog-import"
import { joinOnBackground, MEDIA_FOLDER, optimizeImage, PRODUCT_IMAGE_MAX_SIDE } from "../lib/media"
import { NUTRITION_LABEL_FILE_ID, NUTRITION_LABEL_URL } from "../lib/nutrition-label"
import { UPLOADED_MEDIA_MODULE } from "../modules/uploaded-media"
import type UploadedMediaService from "../modules/uploaded-media/service"
import { createVi2ProductWorkflow, type Vi2ProductInput } from "./create-vi2-product"

export type ImportCatalogProductInput = {
  product: CatalogProduct
  // The folder every photo path starts from.
  root: string
  brand_id: string
  category_id: string
  // Shared option ids by title.
  option_ids: Record<string, string>
  location_id: string
}

type StoredFiles = Record<string, { id: string, url: string }>

async function removeStored(container: MedusaContainer, ids: string[]) {
  if (!ids.length) return
  await container.resolve(Modules.FILE).deleteFiles(ids)
  await container.resolve<UploadedMediaService>(UPLOADED_MEDIA_MODULE).deleteUploadedMedias(ids)
}

// Stores every photo and label once, as the Admin uploads do. Photos are tracked
// for the nightly unused-image cleanup; labels are not, because that cleanup
// does not look at the metadata labels live in.
const storeCatalogImagesStep = createStep(
  "store-catalog-images",
  async ({ product, root }: Pick<ImportCatalogProductInput, "product" | "root">, { container }) => {
    const { photos, labels } = imagesOf(product)
    const read = (path: string) => readFile(join(root, path))
    const store = async (key: string, bytes: () => Promise<Buffer>, name: string): Promise<[string, FileDTO]> => {
      try {
        const image = await optimizeImage(await bytes(), { maxSide: PRODUCT_IMAGE_MAX_SIDE })
        if (typeof image === "string") throw new MedusaError(MedusaError.Types.INVALID_DATA, "not a readable image")
        const file = await container.resolve(Modules.FILE).createFiles({ filename: `${name}.${image.extension}`, mimeType: image.mimeType, content: image.content.toString("base64"), access: "public" })
        return [key, file]
      } catch (error) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, `${product.handle}: could not store ${key}: ${(error as Error).message}`)
      }
    }
    const results = await Promise.allSettled([
      ...photos.map((path) => store(path, () => read(path), `${MEDIA_FOLDER.products}/${randomUUID()}`)),
      ...labels.map((label) => store(labelKey(label), async () => joinOnBackground(await Promise.all(label.files.map(read)), label.background), `${MEDIA_FOLDER.nutrition}/nutrition-label-${product.handle}-${randomUUID()}`)),
    ])
    const stored = results.flatMap((result) => result.status === "fulfilled" ? [result.value] : [])
    const ids = stored.map(([, file]) => file.id)
    // A step that throws is not compensated, so it removes its own files.
    try {
      const failed = results.find((result) => result.status === "rejected")
      if (failed) throw failed.reason
      const tracked = stored.filter(([key]) => photos.includes(key)).map(([, { id, url }]) => ({ id, url }))
      if (tracked.length) await container.resolve<UploadedMediaService>(UPLOADED_MEDIA_MODULE).createUploadedMedias(tracked)
    } catch (error) {
      await removeStored(container, ids)
      throw error
    }
    return new StepResponse<StoredFiles, string[]>(Object.fromEntries(stored.map(([key, { id, url }]) => [key, { id, url }])), ids)
  },
  async (ids, { container }) => {
    if (ids) await removeStored(container, ids)
  }
)

function productInput({ input: { product, brand_id, category_id, option_ids }, files }: { input: ImportCatalogProductInput, files: StoredFiles }): Vi2ProductInput {
  const label = product.label && files[labelKey(product.label)]
  return {
    title: product.title,
    handle: product.handle,
    description: product.description,
    category_ids: [category_id],
    status: product.status,
    discountable: true,
    brand_id,
    health_goals: product.health_goal ? [product.health_goal] : [],
    images: product.photos.map((path) => files[path].url),
    metadata: label ? { [NUTRITION_LABEL_URL]: label.url, [NUTRITION_LABEL_FILE_ID]: label.id } : undefined,
    options: Object.keys(product.variants[0].options).map((title) => ({
      id: option_ids[title],
      value_ids: [],
      new_values: [...new Set(product.variants.map((variant) => variant.options[title]))],
    })),
    variants: product.variants.map((variant) => ({
      title: variant.title,
      sku: variant.sku,
      price: variant.price,
      options: variant.options,
      thumbnail: variant.photo && files[variant.photo].url,
      metadata: {
        ...(variant.description && { description: variant.description }),
        ...(variant.label && { [NUTRITION_LABEL_URL]: files[labelKey(variant.label)].url }),
      },
    })),
  }
}

type StockedVariant = { sku: string, inventory_items: { inventory_item_id: string }[] }

// All or nothing: a product that fails leaves no files, product or stock behind,
// so the import can be run again.
export const importCatalogProductWorkflow = createWorkflow(
  "import-catalog-product",
  (input: ImportCatalogProductInput) => {
    const files = storeCatalogImagesStep(input)
    const productId = createVi2ProductWorkflow.runAsStep({ input: transform({ input, files }, productInput) })
    const { data: variants } = useQueryGraphStep({ entity: "product_variant", fields: ["sku", "inventory_items.inventory_item_id"], filters: { product_id: productId } })
    createInventoryLevelsWorkflow.runAsStep({
      input: transform({ input, variants }, ({ input, variants }) => ({
        inventory_levels: (variants as StockedVariant[]).map((variant) => ({
          inventory_item_id: variant.inventory_items[0].inventory_item_id,
          location_id: input.location_id,
          stocked_quantity: input.product.variants.find((planned) => planned.sku === variant.sku)!.stock,
        })),
      })),
    })
    return new WorkflowResponse(productId)
  }
)
