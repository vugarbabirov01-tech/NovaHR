import { redirect } from "@/i18n/navigation"

type Props = {
  params: Promise<{ locale: string }>
}

// Settings currently has one real section: user management.
export default async function SettingsPage({ params }: Props) {
  const { locale } = await params
  return redirect({ href: "/settings/users", locale })
}
