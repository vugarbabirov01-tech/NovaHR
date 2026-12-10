import { requirePageAccess } from "@/lib/auth/access"
import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"

import { PageTitle } from "@/components/common/page-title"
import { EmployeeImportWizard } from "@/components/employees/import/employee-import-wizard"
import { listImportDrafts } from "@/data/import-draft-store"

type Props = {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "Employees.import" })
  const common = await getTranslations({ locale, namespace: "Common" })

  return { title: `${t("title")} | ${common("appName")}` }
}

export default async function EmployeeImportPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  await requirePageAccess(locale, { permission: "EMPLOYEES_CREATE", wholeOrganization: true })

  const t = await getTranslations("Employees.import")
  const drafts = listImportDrafts()

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={t("title")} description={t("description")} />
      <EmployeeImportWizard initialDrafts={drafts} />
    </div>
  )
}
