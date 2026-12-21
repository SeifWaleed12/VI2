import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Button, Container, Heading, Label, Text, Textarea, toast } from "@medusajs/ui"
import { useState } from "react"

type WidgetProps = { data: { id: string, product_id?: string | null, metadata?: Record<string, unknown> | null } }

// Edits the line only this variant shows on the product page, under the
// product description (e.g. "450 g · 15 servings"). Saved in the variant's
// metadata.description through Medusa's own variant update; that metadata is public.
const VariantDescriptionWidget = ({ data }: WidgetProps) => {
  const [metadata, setMetadata] = useState<Record<string, unknown>>(data.metadata ?? {})
  const [text, setText] = useState(typeof data.metadata?.description === "string" ? data.metadata.description : "")
  const [busy, setBusy] = useState(false)
  const saved = typeof metadata.description === "string" ? metadata.description : ""

  const save = async () => {
    setBusy(true)
    try {
      // Latest metadata from the page, so keys edited in Medusa's own editor are kept.
      const next = { ...(data.metadata ?? {}), description: text.trim() }
      const res = await fetch(`/admin/products/${data.product_id}/variants/${data.id}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ metadata: next }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(body.message || "The size line could not be saved.")
      setMetadata(next)
      setText(next.description)
      toast.success("Size line saved")
    } catch (err: unknown) {
      toast.error("Not saved", { description: err instanceof Error ? err.message : "Something went wrong" })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Size line</Heading>
        <Text size="small" className="text-ui-fg-subtle">Shown under the product description when a shopper picks this variant.</Text>
      </div>
      <div className="flex flex-col gap-y-2 px-6 py-4">
        <Label htmlFor="variant-description">Text</Label>
        <Textarea id="variant-description" rows={2} maxLength={300} placeholder="e.g. 450 g · 15 servings"
          value={text} onChange={(event) => setText(event.target.value)} />
        <div>
          <Button size="small" isLoading={busy} disabled={!data.product_id || text.trim() === saved} onClick={save}>Save</Button>
        </div>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product_variant.details.after",
})

export default VariantDescriptionWidget
