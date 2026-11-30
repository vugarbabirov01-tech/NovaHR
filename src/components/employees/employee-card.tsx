"use client"

import { useTranslations } from "next-intl"
import { Mail, Phone } from "lucide-react"

import { Link } from "@/i18n/navigation"
import { cn, formatLongDate } from "@/lib/utils"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { DisciplineNotice } from "@/components/employees/discipline-notice"
import type { ActivePenalty } from "@/lib/discipline/discipline-rules"
import { WorkStatusBadge } from "@/components/employees/work-status-badge"
import { SmartFilterBadge } from "@/components/employees/smart-filter-badge"
import { EmployeeQuickActions } from "@/components/employees/EmployeeQuickActions"
import { EmployeeAvatarPreview } from "@/components/employees/employee-avatar-preview"
import { calculateAgeFromDateOfBirth, getFullName } from "@/lib/employees"
import type { SmartFilterDefinition } from "@/lib/employee-smart-filters"
import type { WorkStatus } from "@/lib/employee-work-status"
import type { EmployeeListItem } from "@/types/employee-profile"

interface EmployeeCardProps {
  employee: EmployeeListItem
  /** Resolved once per page load by resolveWorkStatus (see
   * employees/page.tsx) — this component never computes it itself. */
  workStatus: WorkStatus
  /** The currently-active HR Action Center card, if any — shown as a
   * temporary badge above the name. Not persisted anywhere; it only reflects
   * why this employee is in the current, already-filtered result set. */
  activeSmartFilter?: SmartFilterDefinition | null
  /** Current Employees list URL (filters/search/status all folded in) —
   * threaded onto the profile link so its "Back to Employees" returns here
   * instead of resetting to a bare /employees. */
  returnTo?: string
  /** A disciplinary penalty in force today, if any. */
  penalty?: ActivePenalty
}

export function EmployeeCard({ employee, workStatus, activeSmartFilter, returnTo, penalty }: EmployeeCardProps) {
  const t = useTranslations("Employees.card")
  const tTable = useTranslations("Employees.table")
  const tCommon = useTranslations("Common")
  const months = tCommon.raw("months") as string[]
  const fullName = getFullName(employee)
  const profileHref = returnTo
    ? `/employees/${employee.id}?returnTo=${encodeURIComponent(returnTo)}`
    : `/employees/${employee.id}`

  return (
    <Card className="group relative transition-all hover:-translate-y-0.5 hover:shadow-md">
      <div className="absolute top-2 right-2 z-10 print:hidden">
        <EmployeeQuickActions employee={{ id: employee.id, fullName }} returnTo={returnTo} />
      </div>

      <CardContent className="flex flex-col gap-3 pt-1">
        <Link
          href={profileHref}
          className="flex items-center gap-4 pr-8 outline-none"
        >
          <EmployeeAvatarPreview
            employee={employee}
            avatarClassName="size-[72px] shrink-0 shadow-sm ring-4 ring-background transition-transform group-hover:scale-[1.03] md:size-[88px] lg:size-[96px]"
            fallbackClassName="bg-accent text-xl font-medium text-accent-foreground md:text-2xl"
          />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            {activeSmartFilter ? <SmartFilterBadge filter={activeSmartFilter} /> : null}
            <span className="truncate text-base font-semibold text-foreground group-hover:text-primary">
              {fullName}
            </span>
            <span className="truncate text-sm text-muted-foreground">{employee.position}</span>
            {/* Employment Status (Active/Terminated/...) is intentionally
             * not shown here — it's implied by the employee even appearing
             * in this (already Active-filtered) list, and showing it next
             * to Work Status produced redundant pairs like "Aktiv · İşdə".
             * EmploymentStatus itself is untouched everywhere else
             * (filtering, reports, the Profile header) — this is the one
             * surface that only ever renders WorkStatus now. */}
            <span className="flex flex-wrap items-center gap-1.5">
              <WorkStatusBadge status={workStatus} />
              {employee.groupName ? <Badge variant="outline">{employee.groupName}</Badge> : null}
            </span>
            <span className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground tabular-nums">{employee.finCode}</span>
              <DisciplineNotice penalty={penalty} />
            </span>
          </div>
        </Link>

        <div className="grid w-full grid-cols-2 gap-x-3 gap-y-2.5 border-t border-border pt-3 text-left text-xs">
          <div className="flex flex-col gap-0.5">
            <span className="text-muted-foreground">{t("company")}</span>
            <span className="truncate font-medium text-foreground">{employee.company || t("noCompany")}</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-muted-foreground">{tTable("columnWorkLocation")}</span>
            <span className="truncate font-medium text-foreground">{employee.workLocation}</span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-muted-foreground">{t("hireDate")}</span>
            <span className="font-medium text-foreground tabular-nums">
              {formatLongDate(employee.hireDate, months)}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-muted-foreground">{t("manager")}</span>
            <span className="truncate font-medium text-foreground">
              {employee.managerName ?? t("noManager")}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-muted-foreground">{t("age")}</span>
            <span className="font-medium text-foreground tabular-nums">
              {calculateAgeFromDateOfBirth(employee.dateOfBirth)} yaş
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-muted-foreground">{t("salary")}</span>
            <span className="truncate font-medium text-foreground tabular-nums">
              {employee.baseSalary} {employee.currency}
            </span>
          </div>
        </div>

        <div className="flex w-full items-center justify-end gap-3 border-t border-border pt-3">
          {employee.phone ? (
            <a
              href={`tel:${employee.phone}`}
              className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              <Phone className="size-3.5 shrink-0" strokeWidth={1.75} />
              <span className="truncate tabular-nums">{employee.phone}</span>
            </a>
          ) : null}
          <Tooltip>
            <TooltipTrigger
              render={
                <a
                  href={`mailto:${employee.email}`}
                  className={cn(buttonVariants({ variant: "ghost", size: "icon-sm" }), "shrink-0")}
                />
              }
            >
              <Mail className="size-3.5" strokeWidth={1.75} />
            </TooltipTrigger>
            <TooltipContent>{employee.email}</TooltipContent>
          </Tooltip>
        </div>
      </CardContent>
    </Card>
  )
}
