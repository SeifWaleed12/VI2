export const NUTRITION_LABEL_URL = "nutrition_label_url"

type LabelledProduct = { metadata: Record<string, unknown> | null, variants?: { metadata: Record<string, unknown> | null }[] }

// A flavor can show the product's own label file, so that file must stay while any variant uses its URL.
export function isLabelUsedByVariant({ metadata, variants }: LabelledProduct): boolean {
  const url = metadata?.[NUTRITION_LABEL_URL]
  return Boolean(url) && Boolean(variants?.some((variant) => variant.metadata?.[NUTRITION_LABEL_URL] === url))
}
