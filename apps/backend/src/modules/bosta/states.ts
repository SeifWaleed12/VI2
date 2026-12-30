// Bosta's state codes: docs.bosta.co, "Get Shipment Status via Webhook".
export const BOSTA_STATES: Readonly<Record<number, string>> = {
  10: "Pickup requested",
  11: "Waiting for route",
  20: "Route assigned",
  21: "Picked up from us",
  22: "Picking up from customer",
  23: "Picked up from customer",
  24: "Received at Bosta warehouse",
  25: "Fulfilled",
  30: "In transit between hubs",
  40: "Picking up",
  41: "Out for delivery",
  45: "Delivered",
  46: "Returned to us",
  47: "Exception",
  48: "Terminated",
  49: "Canceled",
  60: "Returned to stock",
  100: "Lost",
  101: "Damaged",
  102: "Under investigation",
  103: "Awaiting your action",
  104: "Archived",
  105: "On hold",
}

const WITH_BOSTA = [21, 24, 30, 41]
const DELIVERED = 45
const CANCELED = [48, 49]

// "SEND" is a parcel on its way to the customer. The same codes on any other
// type describe a return, which must never mark the order shipped or delivered.
export function milestone(type: string, state: number): "shipped" | "delivered" | null {
  if (type !== "SEND") return null
  if (state === DELIVERED) return "delivered"
  return WITH_BOSTA.includes(state) ? "shipped" : null
}

export const isCanceled = (state: number | undefined) => state !== undefined && CANCELED.includes(state)

export function stateLabel(type: string | undefined, state: number) {
  if (state === 41 && type !== "SEND") return "On its way back to us"
  return BOSTA_STATES[state] ?? `State ${state}`
}
