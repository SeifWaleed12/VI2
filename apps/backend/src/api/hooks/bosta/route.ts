import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { bostaOptions } from "../../../lib/bosta-config"
import { applyBostaUpdate, bostaUpdateSchema, isFromBosta } from "../../../lib/bosta-updates"

// POST /hooks/bosta - Bosta reports a change in a delivery's state.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  if (!isFromBosta(bostaOptions()?.webhookSecret, req.headers.authorization)) return res.status(401).json({ message: "Unauthorized" })
  const update = bostaUpdateSchema.safeParse(req.body)
  if (!update.success) return res.status(400).json({ message: "Unreadable delivery update" })
  await applyBostaUpdate(req.scope, update.data)
  res.json({ received: true })
}
