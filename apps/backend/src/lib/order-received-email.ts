import { escapeHtml } from "./email-html"
import { brandedEmail } from "./email-layout"

export type ReceivedOrder = {
  id: string
  display_id?: number | string | null
  currency_code?: string | null
  // Before discounts; discount_total covers item and delivery discounts.
  original_item_total?: number | null
  original_shipping_total?: number | null
  discount_total?: number | null
  total?: number | null
  items?: { title?: string | null, variant_title?: string | null, quantity?: number | null, original_total?: number | null }[] | null
  shipping_address?: { first_name?: string | null, address_1?: string | null, city?: string | null } | null
}

// One key per order and attempt. Medusa 2.21 cannot record a retry under a key
// whose earlier send failed (it updates a notification id it never created), so
// each attempt gets its own key; the subscriber skips orders already emailed.
export const orderReceivedKey = (orderId: string, attempt: number) => `order-received:${orderId}:${attempt}`

const money = (value: number | null | undefined, currency: string) =>
  `${new Intl.NumberFormat("en-EG", { maximumFractionDigits: 2 }).format(Number(value ?? 0))} ${currency}`

// The store does not know the shopper's language for every order, so the email
// carries Arabic first, then English. It states only what is true when the
// order is placed: received, what was ordered, the totals and the address.
export function orderReceivedContent(order: ReceivedOrder) {
  const number = String(order.display_id ?? order.id)
  const currency = (order.currency_code ?? "egp").toUpperCase()
  const items = (order.items ?? []).map((item) => ({
    name: [item.title, item.variant_title].filter(Boolean).join(" - "),
    quantity: item.quantity ?? 1,
    total: money(item.original_total, currency),
  }))
  const discount = Number(order.discount_total ?? 0)
  const address = order.shipping_address
  const addressLine = [address?.address_1, address?.city].filter(Boolean).join(", ")
  const name = address?.first_name?.trim()

  const text = [
    `${name ? `أهلاً ${name}، ` : ""}استلمنا طلبك رقم #${number}. شكراً لاختيارك Vi2.`,
    "",
    `${name ? `Hi ${name}, ` : ""}we've received your order #${number}. Thank you for shopping with Vi2.`,
    "",
    ...items.map((item) => `${item.quantity} × ${item.name}: ${item.total}`),
    "",
    `Subtotal / المجموع: ${money(order.original_item_total, currency)}`,
    ...(discount > 0 ? [`Discount / الخصم: -${money(discount, currency)}`] : []),
    `Delivery / التوصيل: ${money(order.original_shipping_total, currency)}`,
    `Total / الإجمالي: ${money(order.total, currency)}`,
    ...(addressLine ? ["", `Delivery address / عنوان التوصيل: ${addressLine}`] : []),
  ].join("\n")

  const row = (label: string, value: string, bold = false) =>
    `<tr><td style="padding:6px 0">${label}</td><td style="padding:6px 0;text-align:right;white-space:nowrap${bold ? ";font-weight:700" : ""}">${escapeHtml(value)}</td></tr>`
  const table = (rows: string) =>
    `<table width="100%" cellpadding="0" cellspacing="0" style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#11110f">${rows}</table>`
  const reference = `<strong dir="ltr">#${escapeHtml(number)}</strong>`
  const html = brandedEmail({
    arabic: {
      title: "تم استلام طلبك",
      lines: [`${name ? `أهلاً ${escapeHtml(name)}، ` : ""}استلمنا طلبك رقم ${reference}. شكراً لاختيارك Vi2.`],
    },
    english: {
      title: "Order received",
      lines: [`${name ? `Hi ${escapeHtml(name)}, ` : ""}we've received your order ${reference}. Thank you for shopping with Vi2.`],
    },
    details: table(items.map((item) => row(`${item.quantity} × ${escapeHtml(item.name)}`, item.total)).join(""))
      + `<div style="margin:8px 0;border-top:1px solid #ded9d2"></div>`
      + table(row("Subtotal / المجموع", money(order.original_item_total, currency))
        + (discount > 0 ? row("Discount / الخصم", `-${money(discount, currency)}`) : "")
        + row("Delivery / التوصيل", money(order.original_shipping_total, currency))
        + row("<strong>Total / الإجمالي</strong>", money(order.total, currency), true)
        + (addressLine ? `<tr><td colspan="2" style="padding:16px 0 0;line-height:1.6">Delivery address / عنوان التوصيل:<br>${escapeHtml(addressLine)}</td></tr>` : "")),
  })

  return { subject: `Vi2: order #${number} received | تم استلام طلبك #${number}`, text, html }
}
