import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { BOSTA_PROVIDER_ID, bostaOptions } from "../../../../../lib/bosta-config"
import { BostaClient, BostaError } from "../../../../../modules/bosta/client"

// GET /admin/fulfillments/:id/bosta-label - the parcel's label as a PDF. It is
// read from Bosta each time and never stored: it holds the customer's address.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { data: [fulfillment] } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "fulfillment", fields: ["labels.tracking_number"], filters: { id: req.params.id, provider_id: BOSTA_PROVIDER_ID },
  })
  const trackingNumber = fulfillment?.labels?.[0]?.tracking_number
  const options = bostaOptions()
  if (!trackingNumber || !options) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This fulfillment has no Bosta label.")
  try {
    const pdf = await new BostaClient(options.apiKey).label(trackingNumber)
    res.setHeader("Content-Type", "application/pdf")
    res.setHeader("Content-Disposition", `inline; filename="bosta-label.pdf"`)
    res.setHeader("Cache-Control", "no-store")
    res.send(pdf)
  } catch (error) {
    if (!(error instanceof BostaError)) throw error
    req.scope.resolve(ContainerRegistrationKeys.LOGGER).error(`Could not get the label of Bosta delivery ${trackingNumber}: ${error.message}${error.detail ? ` - ${error.detail}` : ""}`)
    res.status(502).json({ message: "Bosta did not return the label. Try again, or print it from Bosta's dashboard." })
  }
}
