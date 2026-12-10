import { requirePageAccess } from "@/lib/auth/access"
import { ROUTE_RULES } from "@/lib/auth/access-scope"
import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"

import { PageTitle } from "@/components/common/page-title"
import { EmployeeGroupsPageClient } from "@/components/master-data/employee-groups-page-client"
import { findAllEmployeeGroups } from "@/repositories/employee-group-repository"
import { findAllEmployees } from "@/repositories/employee-repository"

type Props = {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "Pages.employeeGroups" })
  const common = await getTranslations({ locale, namespace: "Common" })

  return { title: `${t("title")} | ${common("appName")}` }
}

export default async function EmployeeGroupsPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  await requirePageAccess(locale, ROUTE_RULES["/employee-groups"])

  const t = await getTranslations("Pages.employeeGroups")
  const [groups, employees] = await Promise.all([findAllEmployeeGroups(), findAllEmployees()])

  // Active employees only, the same population the dashboard counts.
  const activeCountByGroupId: Record<string, number> = {}
  let withoutGroup = 0
  for (const employee of employees) {
    if (employee.employmentStatus !== "active") continue
    const groupId = employee.employment.groupId
    if (groupId) activeCountByGroupId[groupId] = (activeCountByGroupId[groupId] ?? 0) + 1
    else withoutGroup += 1
  }

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={t("title")} description={t("description")} />
      <EmployeeGroupsPageClient
        groups={groups}
        activeCountByGroupId={activeCountByGroupId}
        withoutGroup={withoutGroup}
      />
    </div>
  )
}
