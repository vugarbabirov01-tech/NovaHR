import { requirePageAccess } from "@/lib/auth/access"
import { canSeeSalary, computeScope, filterEmployeesByScope } from "@/lib/auth/access-scope"
import type { PermissionKey } from "@/lib/auth/permissions"
import { ROUTE_RULES } from "@/lib/auth/access-scope"
import { Suspense } from "react"
import type { Metadata } from "next"
import { Loader2 } from "lucide-react"
import { getTranslations, setRequestLocale } from "next-intl/server"

import { PageTitle } from "@/components/common/page-title"
import { EmployeeListClient } from "@/components/employees/employee-list-client"
import { findAllEmployees } from "@/repositories/employee-repository"
import { findAllBranches } from "@/repositories/branch-repository"
import { findAllEmployeeGroups } from "@/repositories/employee-group-repository"
import { toListItem } from "@/types/employee-profile"
import { resolveWorkStatus, type WorkStatus } from "@/lib/employee-work-status"
import { loadWorkStatusContext } from "@/lib/employee-work-status-loader"
import { toBranchesById } from "@/lib/employees"
import { listActivePenalties } from "@/lib/discipline/discipline-service"

type Props = {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "Employees.list" })
  const common = await getTranslations({ locale, namespace: "Common" })

  return { title: `${t("title")} | ${common("appName")}` }
}

export default async function EmployeesPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  const { session, scope } = await requirePageAccess(locale, ROUTE_RULES["/employees"])

  const t = await getTranslations("Employees.list")
  const [employeeProfiles, branches, groups] = await Promise.all([
    findAllEmployees().then((all) => filterEmployeesByScope(scope, all)),
    findAllBranches(),
    findAllEmployeeGroups(),
  ])
  const branchesById = toBranchesById(branches)
  const groupsById = new Map(groups.map((group) => [group.id, group]))
  const showSalary = canSeeSalary(session.roles)
  const has = (permission: PermissionKey) => {
    const s = computeScope(session.roles, permission)
    return s.granted && s.all
  }
  const employees = employeeProfiles.map((profile) => {
    const item = toListItem(profile, branchesById, groupsById)
    return showSalary ? item : { ...item, baseSalary: 0, grossSalary: undefined }
  })

  // One fetch for every employee's current work status, instead of one
  // per row — see loadWorkStatusContext's own doc comment. Plain Record,
  // not a Map, so it serializes across the Server -> Client boundary.
  const workStatusContext = await loadWorkStatusContext()
  const workStatusByEmployeeId: Record<string, WorkStatus> = {}
  for (const employee of employees) {
    workStatusByEmployeeId[employee.id] = resolveWorkStatus(employee.id, workStatusContext)
  }

  const penaltyByEmployeeId = await listActivePenalties()

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={t("title")} description={t("description")} />
      <Suspense
        fallback={
          <div className="flex items-center justify-center py-16">
            <Loader2 className="size-6 animate-spin text-muted-foreground" strokeWidth={1.75} />
          </div>
        }
      >
        <EmployeeListClient
          employees={employees}
          groups={groups.map(({ id, name, active }) => ({ id, name, active }))}
          workStatusByEmployeeId={workStatusByEmployeeId}
          penaltyByEmployeeId={penaltyByEmployeeId}
          capabilities={{
            create: has("EMPLOYEES_CREATE"),
            import: has("EMPLOYEES_CREATE"),
            importSalaries: has("PAYROLL_EDIT"),
            experienceReview: has("EMPLOYEES_EDIT"),
            export: has("REPORTS_EXPORT"),
          }}
        />
      </Suspense>
    </div>
  )
}
