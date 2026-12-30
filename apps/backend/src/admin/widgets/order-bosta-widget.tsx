import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Button, Container, Heading, Text } from "@medusajs/ui"
import type { BostaFulfillmentData } from "../../modules/bosta/service"
import { stateLabel } from "../../modules/bosta/states"

// Medusa's id for the provider (lib/bosta-config.ts, which the browser cannot load).
const BOSTA_PROVIDER_ID = "bosta_bosta"

type Fulfillment = {
  id: string
  provider_id?: string
  canceled_at?: string | null
  data?: BostaFulfillmentData | null
  labels?: { tracking_number: string }[]
}
type WidgetProps = { data: { fulfillments?: Fulfillment[] } }

// Where each Bosta parcel of the order is, and its label to print.
const OrderBostaWidget = ({ data: order }: WidgetProps) => {
  const parcels = (order.fulfillments ?? []).filter((f) => f.provider_id === BOSTA_PROVIDER_ID && !f.canceled_at && f.labels?.length)
  if (!parcels.length) return null
  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Bosta delivery</Heading>
      </div>
      {parcels.map(({ id, data, labels }) => (
        <div key={id} className="flex flex-col gap-y-2 px-6 py-4">
          <Text size="small" weight="plus">{labels![0].tracking_number}</Text>
          <Text size="small" className="text-ui-fg-subtle">
            {data?.state ? stateLabel(data.type, data.state) : "Waiting for Bosta's first update"}
            {data?.state_at ? `, ${new Date(data.state_at).toLocaleString()}` : ""}
          </Text>
          {data?.exception_reason && <Text size="small" className="text-ui-fg-error">{data.exception_reason}</Text>}
          <div>
            <Button size="small" variant="secondary" asChild>
              <a href={`/admin/fulfillments/${id}/bosta-label`} target="_blank" rel="noreferrer">Print label</a>
            </Button>
          </div>
        </div>
      ))}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.side.after",
})

export default OrderBostaWidget
