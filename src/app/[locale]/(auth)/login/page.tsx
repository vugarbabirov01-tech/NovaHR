import { setRequestLocale } from "next-intl/server"

import { redirect } from "@/i18n/navigation"
import { LoginForm } from "@/components/auth/login-form"
import { getSession } from "@/lib/auth/session"

type Props = { params: Promise<{ locale: string }> }

export default async function LoginPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)

  const session = await getSession()
  if (session) redirect({ href: session.user.mustChangePassword ? "/change-password" : "/dashboard", locale })

  return <LoginForm locale={locale} />
}
