import type { MedusaContainer } from "@medusajs/framework/types"
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows"
import { rasterImage } from "../../../../../lib/brand-logo"
import { MEDIA_FOLDER, MIN_PRODUCT_IMAGE_SIDE, optimizeImage, PRODUCT_IMAGE_MAX_SIDE } from "../../../../../lib/media"
import { nutritionLabelSchema } from "../../../../validators"

const MAX_BYTES = 10 * 1024 * 1024
const NOT_AN_IMAGE = "The label must be a PNG, JPG or WebP image up to 10 MB."
// Kept in the product's metadata, which the store API already returns. Not a
// product image, so it stays out of the gallery and the unused-image cleanup.
const LABEL_URL = "nutrition_label_url"
const LABEL_FILE_ID = "nutrition_label_file_id"

type Product = { id: string, handle: string, metadata: Record<string, unknown> | null, variants?: { metadata: Record<string, unknown> | null }[] }

async function product(req: MedusaRequest): Promise<Product> {
  const { data: [found] } = await req.scope.resolve(ContainerRegistrationKeys.QUERY)
    .graph({ entity: "product", fields: ["id", "handle", "metadata", "variants.metadata"], filters: { id: req.params.id } })
  if (!found) throw new MedusaError(MedusaError.Types.NOT_FOUND, `Product ${req.params.id} was not found`)
  return found as Product
}

// An undeleted file only costs storage, so a failure is logged, not returned.
async function deleteFile(container: MedusaContainer, fileId: unknown) {
  if (typeof fileId !== "string" || !fileId) return
  try {
    await container.resolve(Modules.FILE).deleteFiles(fileId)
  } catch {
    container.resolve(ContainerRegistrationKeys.LOGGER).warn(`Could not delete nutrition label file ${fileId}`)
  }
}

// A flavor can show the same file (variant metadata nutrition_label_url), so the
// product's old file is deleted only when no variant still uses it.
async function deleteOldLabel(container: MedusaContainer, before: Product) {
  const url = before.metadata?.[LABEL_URL]
  if (before.variants?.some((variant) => url && variant.metadata?.[LABEL_URL] === url)) return
  await deleteFile(container, before.metadata?.[LABEL_FILE_ID])
}

// Only the label keys are sent: Medusa merges them into the stored metadata, so
// other keys edited meanwhile are kept, and "" removes a key.
// shortcut: two uploads at once each delete only the file they read first, so
// one new file can be left unused (storage only); add a per-product lock if it shows up.
const saveLabel = (req: MedusaRequest, productId: string, url: string, fileId: string) =>
  updateProductsWorkflow(req.scope).run({ input: { selector: { id: productId }, update: { metadata: { [LABEL_URL]: url, [LABEL_FILE_ID]: fileId } } } })

// POST /admin/products/:id/nutrition-label - upload the nutrition facts photo,
// replacing any earlier one. Stored before the product points to it; the old
// file is deleted only after the product saved.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const parsed = nutritionLabelSchema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ message: NOT_AN_IMAGE })
  const bytes = Buffer.from(parsed.data.content, "base64")
  // The type is read from the bytes first, so only PNG, JPEG and WebP reach the decoder.
  if (bytes.length > MAX_BYTES || typeof rasterImage(bytes) === "string") return res.status(400).json({ message: NOT_AN_IMAGE })
  const image = await optimizeImage(bytes, { maxSide: PRODUCT_IMAGE_MAX_SIDE, minShortSide: MIN_PRODUCT_IMAGE_SIDE })
  if (image === "too_small") return res.status(400).json({ message: `The label must be at least ${MIN_PRODUCT_IMAGE_SIDE} px on its shorter side, so shoppers can read it.` })
  if (image === "unreadable") return res.status(400).json({ message: NOT_AN_IMAGE })

  const current = await product(req)
  let file: { id: string, url: string }
  try {
    file = await req.scope.resolve(Modules.FILE).createFiles({
      filename: `${MEDIA_FOLDER.nutrition}/nutrition-label-${current.handle}.${image.extension}`,
      mimeType: image.mimeType,
      content: image.content.toString("base64"),
      access: "public",
    })
  } catch {
    req.scope.resolve(ContainerRegistrationKeys.LOGGER).error(`Could not store a nutrition label for product ${current.id}`)
    return res.status(500).json({ message: "The label could not be stored. Try again." })
  }
  try {
    await saveLabel(req, current.id, file.url, file.id)
  } catch (error) {
    await deleteFile(req.scope, file.id)
    throw error
  }
  // The file provider gives every upload its own key; the check guards a provider that does not.
  if (current.metadata?.[LABEL_FILE_ID] !== file.id) await deleteOldLabel(req.scope, current)
  res.json({ nutrition_label: { url: file.url } })
}

// DELETE /admin/products/:id/nutrition-label - remove the label; the product
// page then shows no nutrition facts section.
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const current = await product(req)
  await saveLabel(req, current.id, "", "")
  await deleteOldLabel(req.scope, current)
  res.json({ nutrition_label: null })
}
