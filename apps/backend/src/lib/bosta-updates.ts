import { createHash, timingSafeEqual } from "node:crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { z } from "@medusajs/framework/zod"
import { createOrderShipmentWorkflow, markOrderFulfillmentAsDeliveredWorkflow } from "@medusajs/medusa/core-flows"
import type { BostaFulfillmentData } from "../modules/bosta/service"
import { milestone } from "../modules/bosta/states"
import { BOSTA_PROVIDER_ID } from "./bosta-config"

// Bosta documents the tracking number as text but sends a number in its examples.
export const bostaUpdateSchema = z.object({
  trackingNumber: z.union([z.string().min(1).max(64), z.number().int()]).transform(String),
  state: z.coerce.number().int(),
  type: z.string().max(64),
  timeStamp: z.coerce.number().int().positive(),
  exceptionReason: z.string().transform((reason) => reason.slice(0, 300)).nullish(),
})
export type BostaUpdate = z.infer<typeof bostaUpdateSchema>

type Fulfillment = {
  id: string
  data: BostaFulfillmentData | null
  shipped_at: unknown
  delivered_at: unknown
  canceled_at: unknown
  labels: { id: string, tracking_number: string, tracking_url: string, label_url: string }[]
  items: { line_item_id: string, quantity: number }[]
  order?: { id: string } | null
}

const digest = (value: string) => createHash("sha256").update(value).digest()

export const isFromBosta = (secret: string | undefined, header: string | undefined) =>
  !!secret && !!header && timingSafeEqual(digest(secret), digest(header))

// Returns false when the parcel is not one of ours: the client's Bosta account
// may also ship orders that were not placed on this store.
export async function applyBostaUpdate(container: MedusaContainer, update: BostaUpdate) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [known] } = await query.graph({
    entity: "fulfillment", fields: ["id"],
    filters: { provider_id: BOSTA_PROVIDER_ID, labels: { tracking_number: update.trackingNumber } },
  })
  if (!known) return false
  await container.resolve(Modules.LOCKING).execute(`bosta-update:${known.id}`, () => record(container, known.id, update), { timeout: 10, expire: 60 })
  return true
}

// Safe to repeat, and safe out of order: each milestone happens once, and an
// older update never replaces a newer status. The status is saved last, so an
// update that failed halfway is completed when it is sent again.
async function record(container: MedusaContainer, id: string, update: BostaUpdate) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: [found] } = await query.graph({
    entity: "fulfillment",
    fields: ["id", "data", "shipped_at", "delivered_at", "canceled_at", "labels.*", "items.line_item_id", "items.quantity", "order.id"],
    filters: { id },
  })
  const fulfillment = found as unknown as Fulfillment
  const orderId = fulfillment.order?.id
  const reached = milestone(update.type, update.state)
  if (reached && orderId && !fulfillment.canceled_at) {
    if (!fulfillment.shipped_at && !fulfillment.delivered_at) {
      await createOrderShipmentWorkflow(container).run({
        input: {
          order_id: orderId, fulfillment_id: id,
          items: fulfillment.items.map((item) => ({ id: item.line_item_id, quantity: item.quantity })),
          // Medusa replaces the labels with what it is given.
          labels: fulfillment.labels.map(({ id, tracking_number, tracking_url, label_url }) => ({ id, tracking_number, tracking_url, label_url })),
        },
      })
    }
    // Vi2 Points follow from Medusa's delivery event (subscribers/points-on-delivery.ts).
    if (reached === "delivered" && !fulfillment.delivered_at) {
      await markOrderFulfillmentAsDeliveredWorkflow(container).run({ input: { orderId, fulfillmentId: id } })
    }
  }
  if ((fulfillment.data?.state_at ?? 0) > update.timeStamp) return
  await container.resolve(Modules.FULFILLMENT).updateFulfillment(id, {
    data: { ...fulfillment.data, type: update.type, state: update.state, state_at: update.timeStamp, exception_reason: update.exceptionReason ?? undefined },
  })
}
