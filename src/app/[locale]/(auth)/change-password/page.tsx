import { setRequestLocale } from "next-intl/server"

import { ChangePasswordForm } from "@/components/auth/change-password-form"
import { requireSession } from "@/lib/auth/session"

type Props = { params: Promise<{ locale: string }> }

export default async function ChangePasswordPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)

  const session = await requireSession(locale, { allowMustChangePassword: true })

  return <ChangePasswordForm locale={locale} forced={session.user.mustChangePassword} />
}
