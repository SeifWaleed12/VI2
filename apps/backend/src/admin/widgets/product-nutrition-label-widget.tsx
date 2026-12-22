import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { useState } from "react"
import { uploadNutritionLabel } from "../lib/nutrition-label"

type WidgetProps = { data: { id: string, metadata?: Record<string, unknown> | null } }

// The photo of the product's nutrition facts, shown under the description on
// the product page. It is not one of the product images.
const ProductNutritionLabelWidget = ({ data }: WidgetProps) => {
  const saved = data.metadata?.nutrition_label_url
  const [url, setUrl] = useState(typeof saved === "string" && saved ? saved : null)
  const [busy, setBusy] = useState(false)

  const upload = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      setUrl(await uploadNutritionLabel(data.id, file))
      toast.success("Nutrition facts label saved")
    } catch (err: unknown) {
      toast.error("Label not saved", { description: err instanceof Error ? err.message : "Something went wrong" })
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      const res = await fetch(`/admin/products/${data.id}/nutrition-label`, { method: "DELETE", credentials: "include" })
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || "The label could not be removed.")
      setUrl(null)
      toast.success("Nutrition facts label removed")
    } catch (err: unknown) {
      toast.error("Label not removed", { description: err instanceof Error ? err.message : "Something went wrong" })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Nutrition facts label</Heading>
      </div>
      <div className="flex flex-col gap-y-4 px-6 py-4">
        {url ? (
          <a href={url} target="_blank" rel="noreferrer" className="bg-ui-bg-component block overflow-hidden rounded-lg border">
            <img src={url} alt="Nutrition facts label" className="max-h-64 w-full object-contain" />
          </a>
        ) : (
          <Text size="small" className="text-ui-fg-subtle">No label yet. Upload a clear photo of the nutrition facts on the pack; shoppers see it under the description.</Text>
        )}
        <Text size="small" className="text-ui-fg-subtle">A flavor with its own label keeps showing it; this one is for the rest.</Text>
        <div className="flex gap-x-2">
          <Button size="small" variant="secondary" asChild>
            <label className="cursor-pointer">
              {busy ? "Saving…" : url ? "Replace" : "Upload"}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy}
                onChange={(e) => { upload(e.target.files?.[0]); e.target.value = "" }} />
            </label>
          </Button>
          {url && <Button size="small" variant="secondary" disabled={busy} onClick={remove}>Remove</Button>}
        </div>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details.after",
})

export default ProductNutritionLabelWidget
