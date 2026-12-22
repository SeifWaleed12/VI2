import { absoluteBase, escapeHtml } from "./email-html"

// One language's part of an email. Title, lines and label are HTML: escape any value put in them.
type Section = { title: string, lines: string[], action?: { label: string, url: string } }

type BrandedEmail = {
  // Shown first, right to left. Staff emails leave it out.
  arabic?: Section
  english: Section
  // Shared by both languages, for example an order's items and totals (HTML).
  details?: string
}

const FONT = "font-family:Arial,Helvetica,sans-serif"
const INK = "#11110f"
const MUTED = "#5e5a55"
const LINE = "#ded9d2"

const section = ({ title, lines, action }: Section, rtl: boolean) => {
  const align = rtl ? "right" : "left"
  return `<div dir="${rtl ? "rtl" : "ltr"}" lang="${rtl ? "ar" : "en"}" style="${FONT};color:${INK};text-align:${align}">`
    + `<h1 style="margin:0 0 12px;font-size:22px;line-height:1.35">${title}</h1>`
    + lines.map((line) => `<p style="margin:0 0 12px;font-size:16px;line-height:1.6">${line}</p>`).join("")
    + (action
      ? `<table role="presentation" cellpadding="0" cellspacing="0" align="${align}" style="margin:8px 0 4px"><tr><td bgcolor="${INK}" style="border-radius:6px">`
        + `<a href="${escapeHtml(action.url)}" style="display:inline-block;padding:14px 28px;${FONT};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none">${action.label}</a>`
        + `</td></tr></table><div style="clear:both"></div>`
      : "")
    + `</div>`
}

const row = (content: string, style: string) => `<tr><td style="padding:24px 32px;${style}">${content}</td></tr>`

// The frame every Vi2 email shares: logo, the message, footer. Email apps drop
// style sheets and modern layout, so it is tables with inline styles. The logo
// is served by the storefront; without a public STOREFRONT_URL it is the name.
export function brandedEmail({ arabic, english, details }: BrandedEmail, env: NodeJS.ProcessEnv = process.env) {
  const site = absoluteBase(env.STOREFRONT_URL)
  const contact = env.RESEND_REPLY_TO?.trim()
  const logo = site
    ? `<img src="${escapeHtml(site)}/brand/vi2-logo-mark-black.png" alt="Vi2" width="34" height="56" style="display:inline-block;border:0;${FONT};font-size:24px;font-weight:700;color:${INK}">`
    : `<strong style="${FONT};font-size:24px;color:${INK}">Vi2</strong>`
  const link = (href: string, label: string) => `<a href="${escapeHtml(href)}" style="color:${MUTED}">${escapeHtml(label)}</a>`
  const footer = [
    ...(site ? [link(site, site.replace(/^https?:\/\//i, ""))] : []),
    ...(contact ? [link(`mailto:${contact}`, contact)] : []),
  ]
  const divider = `border-top:1px solid ${LINE}`
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>`
    + `<body style="margin:0;padding:0;background:#f5f2ed">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f5f2ed"><tr><td align="center" style="padding:24px 12px">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:560px;border-radius:8px;overflow:hidden">`
    + row(logo, "background:#eee6db;text-align:center")
    + (arabic ? row(section(arabic, true), "") : "")
    + row(section(english, false), arabic ? divider : "")
    + (details ? row(details, divider) : "")
    + row(["Vi2", ...footer].join(" &middot; "), `${divider};${FONT};font-size:13px;color:${MUTED};text-align:center`)
    + `</table></td></tr></table></body></html>`
}
