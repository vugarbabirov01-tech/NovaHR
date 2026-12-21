import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"
import { SlidersHorizontal } from "lucide-react"

import { PageTitle } from "@/components/common/page-title"
import { CalculatorReportClient } from "@/components/salary-calculator/calculator-report-client"
import { buttonVariants } from "@/components/ui/button"
import { Link } from "@/i18n/navigation"
import { requirePageAccess } from "@/lib/auth/access"
import { computeScope, ROUTE_RULES } from "@/lib/auth/access-scope"
import { loadCalculator } from "@/lib/salary-calculator/service"

type Props = {
  params: Promise<{ locale: string }>
}

// Service years and headcounts move with every visit.
export const dynamic = "force-dynamic"

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "SalaryCalculator" })
  const common = await getTranslations({ locale, namespace: "Common" })
  return { title: `${t("reportTitle")} | ${common("appName")}` }
}

export default async function SalaryCalculatorPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  const { session } = await requirePageAccess(locale, ROUTE_RULES["/salary-calculator"])
  const editScope = computeScope(session.roles, "PAYROLL_EDIT")
  const t = await getTranslations("SalaryCalculator")
  const { config, rows, groups } = await loadCalculator()

  return (
    <div className="flex flex-col gap-6">
      <PageTitle
        title={t("reportTitle")}
        description={t("reportDescription")}
        actions={
          <Link href="/salary-calculator/settings" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <SlidersHorizontal /> {t("settingsLink")}
          </Link>
        }
      />
      <CalculatorReportClient
        rows={rows}
        groups={groups}
        locations={[...new Set(rows.map((r) => r.workLocation).filter(Boolean))].sort((a, b) => a.localeCompare(b, "az"))}
        categories={config.categories.map((c) => c.name)}
        departments={config.departments}
        licences={Object.keys(config.licenceBases)}
        distinctions={Object.keys(config.distinctions)}
        canEdit={editScope.granted && editScope.all}
        locale={locale}
      />
    </div>
  )
}
