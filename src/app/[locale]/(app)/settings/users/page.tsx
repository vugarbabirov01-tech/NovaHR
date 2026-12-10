import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"

import { PageTitle } from "@/components/common/page-title"
import { UsersAdmin } from "@/components/settings/users-admin"
import { requirePageAccess } from "@/lib/auth/access"
import { ROUTE_RULES } from "@/lib/auth/access-scope"
import { listUserRows } from "@/lib/auth/user-admin-service"
import { findActiveBranches } from "@/repositories/branch-repository"
import { findActiveCompanies } from "@/repositories/company-repository"

type Props = {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "Users" })
  const common = await getTranslations({ locale, namespace: "Common" })
  return { title: `${t("title")} | ${common("appName")}` }
}

export const dynamic = "force-dynamic"

export default async function UsersPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  const { session } = await requirePageAccess(locale, ROUTE_RULES["/settings"])

  const t = await getTranslations("Users")
  const [users, branches, companies] = await Promise.all([listUserRows(), findActiveBranches(), findActiveCompanies()])

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={t("title")} description={t("description")} />
      <UsersAdmin
        users={users}
        currentUserId={session.user.id}
        branches={branches.map((b) => ({ id: b.id, name: b.name }))}
        companies={companies.map((c) => ({ id: c.id, name: c.name }))}
      />
    </div>
  )
}
