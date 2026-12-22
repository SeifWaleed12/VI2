import type { ActorType } from "./login-attempts"
import { absoluteBase, tokenFingerprint } from "./email-html"
import { brandedEmail } from "./email-layout"

export type ResetLinkTargets = {
  // Where the storefront is served, from STOREFRONT_URL.
  storefrontUrl?: string
  // Where the admin dashboard is served, as Medusa's admin config describes it.
  admin: { backendUrl?: string, path?: string }
}

// Customers reset on the storefront page; staff on the dashboard's own reset
// page, the same one its "Copy reset password link" opens.
export function resetPasswordUrl(actorType: ActorType, { storefrontUrl, admin }: ResetLinkTargets, token: string): string | null {
  const query = `?token=${encodeURIComponent(token)}`
  if (actorType === "customer") {
    const base = absoluteBase(storefrontUrl)
    return base ? `${base}/account/reset-password${query}` : null
  }
  const base = absoluteBase(admin.backendUrl)
  const adminPath = admin.path && admin.path !== "/" ? admin.path : ""
  return base ? `${base}${adminPath}/reset-password${query}` : null
}

export const resetEmailKey = (token: string) => `password-reset-email:${tokenFingerprint(token)}`

// Medusa's reset token expires after 15 minutes.
export function resetEmailContent(url: string) {
  return {
    subject: "Vi2: reset your password | إعادة تعيين كلمة المرور",
    text: `تلقينا طلبًا لإعادة تعيين كلمة المرور الخاصة بك.\n\nاختر كلمة مرور جديدة:\n${url}\n\nتنتهي صلاحية الرابط خلال 15 دقيقة. إذا لم تطلب ذلك، فتجاهل هذه الرسالة؛ لم تتغير كلمة المرور.`
      + `\n\nWe received a request to reset your password.\n\nChoose a new password:\n${url}\n\nThe link expires in 15 minutes. If you did not ask for this, ignore this email; your password has not changed.`,
    html: brandedEmail({
      arabic: {
        title: "إعادة تعيين كلمة المرور",
        lines: ["تلقينا طلبًا لإعادة تعيين كلمة المرور الخاصة بك.", "تنتهي صلاحية الرابط خلال 15 دقيقة. إذا لم تطلب ذلك، فتجاهل هذه الرسالة؛ لم تتغير كلمة المرور."],
        action: { label: "اختر كلمة مرور جديدة", url },
      },
      english: {
        title: "Reset your password",
        lines: ["We received a request to reset your password.", "The link expires in 15 minutes. If you did not ask for this, ignore this email; your password has not changed."],
        action: { label: "Choose a new password", url },
      },
    }),
  }
}
