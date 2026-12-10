import { requirePageAccess } from "@/lib/auth/access"
import { ROUTE_RULES } from "@/lib/auth/access-scope"
import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"

import { PageTitle } from "@/components/common/page-title"
import { AttendanceTenantSection } from "@/components/attendance/attendance-tenant-section"
import { attendanceProvider } from "@/lib/integrations/attendance-qr-provider"
import { restrictAttendanceToLocations } from "@/lib/attendance-scope"
import { findAllBranches } from "@/repositories/branch-repository"
import { findAllEmployees } from "@/repositories/employee-repository"
import { filterEmployeesByScope } from "@/lib/auth/access-scope"

type Props = {
  params: Promise<{ locale: string }>
}

// Today's check-in/check-out board changes all day as people scan — unlike
// the rest of this app's Prisma-backed pages (which bake into the static
// build and only refresh on redeploy), this one must never freeze on
// whatever AttendanceQR happened to return at build time. Forces a fresh
// attendanceProvider.getTodaySummaries() call on every request.
export const dynamic = "force-dynamic"

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "Pages.attendance" })
  const common = await getTranslations({ locale, namespace: "Common" })

  return { title: `${t("title")} | ${common("appName")}` }
}

export default async function AttendancePage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  const { scope } = await requirePageAccess(locale, ROUTE_RULES["/attendance"])

  const t = await getTranslations("Pages.attendance")
  let summaries = await attendanceProvider.getTodaySummaries()
  if (!scope.all) {
    // Branch-scoped (tabelçi): only the user's own locations. The board
    // names locations as text, so match on the branch names and the work
    // locations of the employees they may see.
    const [branches, employees] = await Promise.all([findAllBranches(), findAllEmployees()])
    const names = new Set<string>()
    for (const branch of branches) if (scope.branchIds.includes(branch.id)) names.add(branch.name)
    for (const employee of filterEmployeesByScope(scope, employees)) {
      if (employee.employment.workLocation) names.add(employee.employment.workLocation)
    }
    summaries = summaries.map((summary) => restrictAttendanceToLocations(summary, names))
  }

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={t("title")} description={t("description")} />

      {summaries.map((summary) => (
        <AttendanceTenantSection key={summary.tenantKey} summary={summary} />
      ))}
    </div>
  )
}
