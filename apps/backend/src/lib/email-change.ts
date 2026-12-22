import { createHmac, timingSafeEqual } from "node:crypto"
import { absoluteBase, escapeHtml } from "./email-html"
import { brandedEmail } from "./email-layout"

export type EmailChange = { customer_id: string, from: string, to: string, credential_stamp: string }
// When the link was made (ms); a link older than the customer's last email
// change is refused, so a used link never works again (see the confirm route).
export type VerifiedEmailChange = EmailChange & { issued_at: number }

const PURPOSE = "email-change"
export const EMAIL_CHANGE_LINK_MINUTES = 60

// The link token is signed with the server's JWT secret and expires within an
// hour; the token itself is not stored.
const signature = (payload: string, secret: string) =>
  createHmac("sha256", `${PURPOSE}:${secret}`).update(payload).digest("base64url")

export function signEmailChange(change: EmailChange, secret: string, now = Date.now()): string {
  const exp = Math.floor(now / 1000) + EMAIL_CHANGE_LINK_MINUTES * 60
  const payload = Buffer.from(JSON.stringify({ purpose: PURPOSE, exp, iat: now, ...change })).toString("base64url")
  return `${payload}.${signature(payload, secret)}`
}

export function verifyEmailChange(token: unknown, secret: string, now = Date.now()): VerifiedEmailChange | null {
  if (typeof token !== "string") return null
  const [payload, given, extra] = token.split(".")
  if (!payload || !given || extra !== undefined) return null
  const expected = Buffer.from(signature(payload, secret))
  const actual = Buffer.from(given)
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"))
    if (data.purpose !== PURPOSE || typeof data.exp !== "number" || typeof data.iat !== "number" || data.exp * 1000 <= now) return null
    if (![data.customer_id, data.from, data.to, data.credential_stamp].every((value) => typeof value === "string" && value)) return null
    return { customer_id: data.customer_id, from: data.from, to: data.to, credential_stamp: data.credential_stamp, issued_at: data.iat }
  } catch {
    return null
  }
}

export function confirmEmailUrl(storefrontUrl: string | undefined, token: string): string | null {
  const base = absoluteBase(storefrontUrl)
  return base ? `${base}/account/confirm-email?token=${encodeURIComponent(token)}` : null
}

// Sent to the new address: the link that makes the change.
export function confirmEmailContent(url: string) {
  return {
    subject: "Vi2: confirm your new email | تأكيد بريدك الإلكتروني الجديد",
    text: `أكّد هذا البريد الإلكتروني لحسابك في Vi2:\n${url}\n\nتنتهي صلاحية الرابط خلال ${EMAIL_CHANGE_LINK_MINUTES} دقيقة. إذا لم تطلب ذلك، فتجاهل هذه الرسالة؛ لن يتغير شيء.`
      + `\n\nConfirm this email address for your Vi2 account:\n${url}\n\nThe link expires in ${EMAIL_CHANGE_LINK_MINUTES} minutes. If you did not ask for this, ignore this email; nothing changes.`,
    html: brandedEmail({
      arabic: {
        title: "تأكيد بريدك الإلكتروني الجديد",
        lines: ["أكّد هذا البريد الإلكتروني لحسابك في Vi2.", `تنتهي صلاحية الرابط خلال ${EMAIL_CHANGE_LINK_MINUTES} دقيقة. إذا لم تطلب ذلك، فتجاهل هذه الرسالة؛ لن يتغير شيء.`],
        action: { label: "تأكيد البريد الجديد", url },
      },
      english: {
        title: "Confirm your new email",
        lines: ["Confirm this email address for your Vi2 account.", `The link expires in ${EMAIL_CHANGE_LINK_MINUTES} minutes. If you did not ask for this, ignore this email; nothing changes.`],
        action: { label: "Confirm my new email", url },
      },
    }),
  }
}

// Sent to the current address, so the owner notices a change they did not ask for.
export function emailChangeNoticeContent(newEmail: string) {
  const address = `<strong dir="ltr">${escapeHtml(newEmail)}</strong>`
  return {
    subject: "Vi2: your email change was requested | طلب تغيير بريدك الإلكتروني",
    text: `طلب شخص ما تغيير البريد الإلكتروني لحسابك في Vi2 إلى ${newEmail}. لن يتغير البريد إلا بعد فتح الرابط المرسل إلى العنوان الجديد.\n\nإذا لم تكن أنت، فغيّر كلمة المرور الآن.`
      + `\n\nSomeone asked to change your Vi2 account email to ${newEmail}. It changes only after the link sent to that address is opened.\n\nIf this was not you, change your password now.`,
    html: brandedEmail({
      arabic: {
        title: "طلب تغيير بريدك الإلكتروني",
        lines: [`طلب شخص ما تغيير البريد الإلكتروني لحسابك في Vi2 إلى ${address}. لن يتغير البريد إلا بعد فتح الرابط المرسل إلى العنوان الجديد.`, "إذا لم تكن أنت، فغيّر كلمة المرور الآن."],
      },
      english: {
        title: "Your email change was requested",
        lines: [`Someone asked to change your Vi2 account email to ${address}. It changes only after the link sent to that address is opened.`, "If this was not you, change your password now."],
      },
    }),
  }
}
