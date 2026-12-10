import { requirePageAccess } from "@/lib/auth/access"
import { ROUTE_RULES } from "@/lib/auth/access-scope"
import type { Metadata } from "next"
import { getTranslations, setRequestLocale } from "next-intl/server"

import { PageTitle } from "@/components/common/page-title"
import { GradesPageClient } from "@/components/master-data/grades-page-client"
import { findAllGrades } from "@/repositories/grade-repository"

type Props = {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "Pages.grades" })
  const common = await getTranslations({ locale, namespace: "Common" })

  return { title: `${t("title")} | ${common("appName")}` }
}

export default async function GradesPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  await requirePageAccess(locale, ROUTE_RULES["/grades"])

  const t = await getTranslations("Pages.grades")
  const grades = await findAllGrades()

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={t("title")} description={t("description")} />
      <GradesPageClient initialGrades={grades} />
    </div>
  )
}
