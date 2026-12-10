import { notFound } from "next/navigation"
import { setRequestLocale } from "next-intl/server"

import { PrintEmployeeCard } from "@/components/employees/print-employee-card"
import { loadEmployeeForPage, profileForViewer } from "@/lib/auth/access"
import { findAllBranches } from "@/repositories/branch-repository"
import { toListItem } from "@/types/employee-profile"
import { resolveWorkStatus } from "@/lib/employee-work-status"
import { loadWorkStatusContext } from "@/lib/employee-work-status-loader"
import { toBranchesById } from "@/lib/employees"

type Props = {
  params: Promise<{ locale: string; id: string }>
}

export default async function EmployeeCardPrintPage({ params }: Props) {
  const { locale, id } = await params
  setRequestLocale(locale)

  const { profile: scopedProfile, access } = await loadEmployeeForPage(locale, { permission: "EMPLOYEES_VIEW" }, id)
  if (!scopedProfile) notFound()
  const profile = profileForViewer(access.session, scopedProfile)

  const [workStatusContext, branches] = await Promise.all([loadWorkStatusContext(), findAllBranches()])
  const workStatus = resolveWorkStatus(profile.id, workStatusContext)

  return <PrintEmployeeCard employee={toListItem(profile, toBranchesById(branches))} workStatus={workStatus} />
}
