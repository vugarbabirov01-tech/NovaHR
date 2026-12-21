import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"

import { ArrowLeft } from "lucide-react"

import { PageTitle } from "@/components/common/page-title"
import { buttonVariants } from "@/components/ui/button"
import { Link } from "@/i18n/navigation"
import { CalculatorSettingsClient } from "@/components/salary-calculator/calculator-settings-client"
import { requirePageAccess } from "@/lib/auth/access"
import { computeScope, ROUTE_RULES } from "@/lib/auth/access-scope"
import { describeConfigChanges } from "@/lib/salary-calculator/changes"
import { positionKey, type SalaryCalculatorConfig } from "@/lib/salary-calculator/config"
import { withDefaults } from "@/lib/salary-calculator/validation"
import { findAllEmployees } from "@/repositories/employee-repository"
import { findCalculatorAudit, findCalculatorSettings } from "@/repositories/salary-calculator-repository"

type Props = {
  params: Promise<{ locale: string }>
}

export const dynamic = "force-dynamic"

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "SalaryCalculator" })
  const common = await getTranslations({ locale, namespace: "Common" })
  return { title: `${t("settingsTitle")} | ${common("appName")}` }
}

export default async function SalaryCalculatorSettingsPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  const { session } = await requirePageAccess(locale, ROUTE_RULES["/salary-calculator"])
  const editScope = computeScope(session.roles, "PAYROLL_EDIT")
  const canEdit = editScope.granted && editScope.all

  const t = await getTranslations("SalaryCalculator")
  const [stored, employees, audit] = await Promise.all([
    findCalculatorSettings(),
    findAllEmployees(),
    findCalculatorAudit({ kind: "settings", take: 30 }),
  ])
  const config = withDefaults(stored?.config)

  // Positions and departments of active employees, with how many hold each.
  const positions = new Map<string, { label: string; count: number }>()
  const departments = new Set<string>()
  for (const e of employees) {
    if (e.employmentStatus !== "active") continue
    const key = positionKey(e.employment.position)
    if (!key) continue
    const entry = positions.get(key) ?? { label: e.employment.position.trim(), count: 0 }
    entry.count += 1
    positions.set(key, entry)
    if (e.employment.department) departments.add(e.employment.department)
  }

  const history = audit.map((entry) => ({
    id: entry.id,
    at: entry.createdAt.toISOString(),
    userName: entry.userName,
    note: entry.note,
    changes: describeConfigChanges(
      withDefaults(entry.before as SalaryCalculatorConfig | null),
      withDefaults(entry.after as SalaryCalculatorConfig | null)
    ),
  }))

  return (
    <div className="flex flex-col gap-6">
      <PageTitle
        title={t("settingsTitle")}
        description={t("settingsDescription")}
        actions={
          <Link href="/salary-calculator" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <ArrowLeft /> {t("backToReport")}
          </Link>
        }
      />
      <CalculatorSettingsClient
        initialConfig={config}
        isDefault={!stored}
        canEdit={canEdit}
        positions={[...positions.entries()].map(([key, v]) => ({ key, ...v })).sort((a, b) => b.count - a.count)}
        novaDepartments={[...departments].sort((a, b) => a.localeCompare(b, "az"))}
        history={history}
      />
    </div>
  )
}
