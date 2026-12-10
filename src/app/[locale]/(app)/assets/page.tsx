import type { Metadata } from "next"
import { requirePageAccess } from "@/lib/auth/access"
import { ROUTE_RULES } from "@/lib/auth/access-scope"
import { Laptop } from "lucide-react"
import { getTranslations, setRequestLocale } from "next-intl/server"

import { PlaceholderPage } from "@/components/common/placeholder-page"


type Props = {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "Pages.assets" })
  const common = await getTranslations({ locale, namespace: "Common" })

  return { title: `${t("title")} | ${common("appName")}` }
}

export default async function AssetsPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)
  await requirePageAccess(locale, ROUTE_RULES["/assets"])

  const t = await getTranslations("Pages.assets")

  return (
    <PlaceholderPage title={t("title")} description={t("description")} icon={Laptop} />
  )
}
