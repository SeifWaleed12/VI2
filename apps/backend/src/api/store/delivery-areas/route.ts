import type { MedusaStoreRequest, MedusaResponse } from "@medusajs/framework/http"
import { deliveryDistricts } from "../../../lib/delivery-areas"
import { BostaError } from "../../../modules/bosta/client"

// GET /store/delivery-areas?governorate=Cairo - the districts to choose from.
export async function GET(req: MedusaStoreRequest, res: MedusaResponse) {
  const { governorate } = req.query
  try {
    const districts = typeof governorate === "string" ? await deliveryDistricts(governorate) : null
    if (!districts) return res.status(400).json({ message: "Unknown governorate" })
    res.json({ districts })
  } catch (error) {
    if (!(error instanceof BostaError)) throw error
    res.status(503).json({ message: "Delivery areas temporarily unavailable. Retry shortly." })
  }
}
