// Sends a nutrition facts photo to POST /admin/products/:id/nutrition-label as
// base64 and returns the stored label's URL. The server checks and optimizes it.
export async function uploadNutritionLabel(productId: string, file: File): Promise<string> {
  // Checked here too, so a large phone photo gets this message, not the body limit's.
  if (file.size > 10 * 1024 * 1024) throw new Error("The label must be a PNG, JPG or WebP image up to 10 MB.")
  const bytes = new Uint8Array(await file.arrayBuffer())
  let binary = ""
  // In chunks: one call with millions of arguments overflows the stack.
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  const res = await fetch(`/admin/products/${productId}/nutrition-label`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: btoa(binary) }),
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(body.message || "The label could not be uploaded.")
  return body.nutrition_label.url
}
