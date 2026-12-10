import { requirePageAccess } from "@/lib/auth/access"
import { ROUTE_RULES } from "@/lib/auth/access-scope"
import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { Banknote, PlusCircle, Users, Wallet } from "lucide-react"

import { PageTitle } from "@/components/common/page-title"
import { KpiCard } from "@/components/common/kpi-card"
import { PayrollPeriodSwitcher } from "@/components/payroll/payroll-period-switcher"
import { PayrollClient } from "@/components/payroll/payroll-client"
import { PayrollPeriodActions } from "@/components/payroll/payroll-period-actions"
import { PayrollGroupSelect } from "@/components/payroll/payroll-group-select"
import { findAdjustmentsByRecordIds } from "@/repositories/payroll-repository"
import { isPeriodEditable } from "@/lib/payroll/payroll-workflow"
import type { PayrollPeriodStatus } from "@/types/payroll"
import { ensurePayrollPeriod } from "@/lib/payroll/payroll-period-service"
import { findAllEmployees } from "@/repositories/employee-repository"
import { buildPayrollRows } from "@/lib/payroll/payroll-rows"
import { findAllEmployeeGroups } from "@/repositories/employee-group-repository"
import { matchesGroupFilter } from "@/lib/employee-groups"
import { ALL_VALUE } from "@/types/employee-filters"
import { formatAzn } from "@/lib/salary-import/apply-salary-update"

type Props = {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ year?: string; month?: string; group?: string }>
}

// Payroll figures change with every visit while a period is still open
// (later phases will let additions/deductions be edited) — never freeze
// this into the build the way most of this app's Prisma-backed pages do.
export const dynamic = "force-dynamic"

function currentPeriod(): { year: number; month: number } {
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() + 1 }
}

function parsePeriod(searchParams: { year?: string; month?: string }): { year: number; month: number } {
  const fallback = currentPeriod()
  const year = Number(searchParams.year)
  const month = Number(searchParams.month)
  const validYear = Number.isInteger(year) && year >= 2000 && year <= 2100 ? year : fallback.year
  const validMonth = Number.isInteger(month) && month >= 1 && month <= 12 ? month : fallback.month
  return { year: validYear, month: validMonth }
}

function pad2(value: number): string {
  return String(value).padStart(2, "0")
}

function formatRangeLabel(startDate: Date, endDate: Date): string {
  const start = `${pad2(startDate.getUTCDate())}.${pad2(startDate.getUTCMonth() + 1)}.${startDate.getUTCFullYear()}`
  const end = `${pad2(endDate.getUTCDate())}.${pad2(endDate.getUTCMonth() + 1)}.${endDate.getUTCFullYear()}`
  return `${start} – ${end}`
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "Pages.payroll" })
  const common = await getTranslations({ locale, namespace: "Common" })

  return { title: `${t("title")} | ${common("appName")}` }
}

export default async function PayrollPage({ params, searchParams }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  await requirePageAccess(locale, ROUTE_RULES["/payroll"])

  const query = await searchParams
  const { year, month } = parsePeriod(query)
  const group = query.group ?? ALL_VALUE

  const t = await getTranslations("Pages.payroll")
  const tPayroll = await getTranslations("Payroll")

  const [{ period, records }, employees, groups] = await Promise.all([
    ensurePayrollPeriod(year, month),
    findAllEmployees(),
    findAllEmployeeGroups(),
  ])

  const adjustments = await findAdjustmentsByRecordIds(records.map((record) => record.id))
  const allRows = buildPayrollRows(records, employees, adjustments, new Map(groups.map((g) => [g.id, g])))
  // The chosen group narrows everything below: totals, table and export.
  const rows = allRows.filter((row) => matchesGroupFilter(row.groupId, group))
  const countByGroup = (id: string | undefined) => allRows.filter((row) => row.groupId === id).length
  const groupOptions = groups
    .map((g) => ({ id: g.id, name: g.name, count: countByGroup(g.id), active: g.active }))
    .filter((g) => g.active || g.count > 0 || g.id === group)

  const totalGross = rows.reduce((sum, row) => sum + (row.grossSalary ?? 0), 0)
  const missingGross = rows.filter((row) => row.grossSalary === undefined).length
  const totalAdditions = rows.reduce((sum, row) => sum + row.additions, 0)
  const totalDeductions = rows.reduce((sum, row) => sum + row.deductions, 0)
  const totalNet = rows.reduce((sum, row) => sum + row.netAmount, 0)

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={t("title")} description={t("description")} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <PayrollPeriodSwitcher
            year={period.year}
            month={period.month}
            rangeLabel={formatRangeLabel(period.startDate, period.endDate)}
            group={group}
          />
          <PayrollGroupSelect
            year={period.year}
            month={period.month}
            value={group}
            groups={groupOptions}
            totalCount={allRows.length}
            withoutGroupCount={countByGroup(undefined)}
          />
        </div>
        <PayrollPeriodActions periodId={period.id} status={period.status as PayrollPeriodStatus} />
      </div>

      {group !== ALL_VALUE ? <p className="text-sm text-muted-foreground">{tPayroll("groupStatusNote")}</p> : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label={tPayroll("kpiEmployeeCount")} value={String(rows.length)} icon={Users} />
        <KpiCard
          label={tPayroll("kpiGrossTotal")}
          value={formatAzn(totalGross)}
          icon={Wallet}
          tooltip={missingGross > 0 ? tPayroll("kpiGrossTooltipMissing", { count: missingGross }) : tPayroll("kpiGrossTooltip")}
        />
        <KpiCard label={tPayroll("kpiNetTotal")} value={formatAzn(totalNet)} icon={Banknote} tooltip={tPayroll("kpiNetTooltip")} />
        <KpiCard
          label={tPayroll("kpiAdjustments")}
          value={`+${formatAzn(totalAdditions).replace(" AZN", "")} / −${formatAzn(totalDeductions).replace(" AZN", "")}`}
          icon={PlusCircle}
        />
      </div>

      <PayrollClient
        rows={rows}
        year={period.year}
        month={period.month}
        locale={locale}
        editable={isPeriodEditable(period.status as PayrollPeriodStatus)}
        group={group}
      />
    </div>
  )
}
