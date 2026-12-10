import type { ReactNode } from "react"
import { setRequestLocale } from "next-intl/server"

import { AppShell } from "@/components/layout/app-shell"
import { allowedRouteHrefs } from "@/lib/auth/access-scope"
import { requireSession } from "@/lib/auth/session"

type Props = {
  children: ReactNode
  params: Promise<{ locale: string }>
}

export default async function AppLayout({ children, params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)

  // Signed-in users only; a temporary password must be changed first.
  const session = await requireSession(locale)
  const user = { name: session.user.fullName, email: session.user.email, roles: session.roles.map((r) => r.name) }

  return <AppShell user={user} allowedHrefs={allowedRouteHrefs(session.roles)}>{children}</AppShell>
}
