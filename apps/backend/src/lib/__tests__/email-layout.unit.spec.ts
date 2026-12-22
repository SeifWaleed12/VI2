import { emailChangeNoticeContent, confirmEmailContent } from "../email-change"
import { brandedEmail } from "../email-layout"
import { inviteEmailContent } from "../invite-email"
import { orderReceivedContent } from "../order-received-email"
import { resetEmailContent } from "../password-reset-email"

const english = { title: "Hello", lines: ["One"], action: { label: "Open", url: "https://vi2.test/x?a=1&b=2" } }

it("frames a message with the logo, a button, the site and the contact inbox", () => {
  const html = brandedEmail({ english }, { STOREFRONT_URL: "https://vi2.test/", RESEND_REPLY_TO: " info@vi2.test " } as unknown as NodeJS.ProcessEnv)
  expect(html).toContain('src="https://vi2.test/brand/vi2-logo-mark-black.png"')
  expect(html).toContain('href="https://vi2.test/x?a=1&amp;b=2"')
  expect(html).toContain('href="https://vi2.test"')
  expect(html).toContain('href="mailto:info@vi2.test"')
})

it("shows the name instead of a broken logo without a public storefront address", () => {
  const html = brandedEmail({ english }, {} as NodeJS.ProcessEnv)
  expect(html).not.toContain("<img")
  expect(html).not.toContain("mailto:")
  expect(html).toContain(">Vi2</strong>")
})

it("puts Arabic before English in every customer email, and keeps the staff invite English", () => {
  const url = "https://vi2.test/link"
  for (const { subject, text, html } of [resetEmailContent(url), confirmEmailContent(url), emailChangeNoticeContent("new@test.dev"), orderReceivedContent({ id: "order_1" })]) {
    expect(subject).toMatch(/[ء-ي]/)
    expect(text).toMatch(/^[ء-ي]/)
    expect(html.indexOf('dir="rtl"')).toBeGreaterThan(-1)
    expect(html.indexOf('dir="rtl"')).toBeLessThan(html.indexOf('lang="en"'))
  }
  expect(inviteEmailContent(url, new Date(0)).html).not.toMatch(/[ء-ي]/)
})
