import { ShieldAlert } from "lucide-react"
import { getTranslations, setRequestLocale } from "next-intl/server"

import { EmptyState } from "@/components/common/empty-state"

type Props = {
  params: Promise<{ locale: string }>
}

// Reached when a signed-in user opens a section their roles do not cover.
// Deliberately does not call requirePageAccess — it is the landing page for
// refusals, so guarding it would loop.
export default async function NoAccessPage({ params }: Props) {
  const { locale } = await params
  setRequestLocale(locale)

  const t = await getTranslations("Auth")

  return <EmptyState icon={ShieldAlert} title={t("noAccessTitle")} description={t("noAccessText")} />
}
