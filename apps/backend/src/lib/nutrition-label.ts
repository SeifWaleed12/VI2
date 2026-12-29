// Both keys are kept in the product's metadata, which the store API already returns. The label is
// not a product image, so it stays out of the gallery and the unused-image cleanup.
export const NUTRITION_LABEL_URL = "nutrition_label_url"
export const NUTRITION_LABEL_FILE_ID = "nutrition_label_file_id"

type LabelledProduct = { metadata: Record<string, unknown> | null, variants?: { metadata: Record<string, unknown> | null }[] }

// A flavor can show the product's own label file, so that file must stay while any variant uses its URL.
export function isLabelUsedByVariant({ metadata, variants }: LabelledProduct): boolean {
  const url = metadata?.[NUTRITION_LABEL_URL]
  return Boolean(url) && Boolean(variants?.some((variant) => variant.metadata?.[NUTRITION_LABEL_URL] === url))
}
