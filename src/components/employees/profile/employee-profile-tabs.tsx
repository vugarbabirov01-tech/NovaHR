"use client"

import { useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { OverviewTab } from "@/components/employees/profile/overview-tab"
import { EmploymentTab } from "@/components/employees/profile/employment-tab"
import { PersonalTab } from "@/components/employees/profile/personal-tab"
import { LabourLawTab } from "@/components/employees/profile/labour-law-tab"
import { LeaveTab } from "@/components/employees/profile/leave-tab"
import { PayrollTab } from "@/components/employees/profile/payroll-tab"
import { DocumentsTab } from "@/components/employees/profile/documents-tab"
import { EducationTab } from "@/components/employees/profile/education-tab"
import { AssetsTab } from "@/components/employees/profile/assets-tab"
import { NotesTab } from "@/components/employees/profile/notes-tab"
import { DisciplineTab } from "@/components/employees/profile/discipline-tab"
import type { DisciplinaryActionView } from "@/lib/discipline/discipline-service"
import { AuditLogTab } from "@/components/employees/profile/audit-log-tab"
import type { LeaveEntitlementSummary } from "@/lib/leave/entitlement-summary"
import type { EmployeeProfile } from "@/types/employee-profile"
import type { OrganizationTreeNode } from "@/types/organization"

interface EmployeeProfileTabsProps {
  profile: EmployeeProfile
  /** Root-to-employee reporting chain (see buildManagerChain) — fetched
   * once, server-side, in page.tsx and only ever consumed by OverviewTab's
   * Organizational Hierarchy card. */
  managerChain: OrganizationTreeNode[]
  /** Everyone below this employee in the reporting tree, not only direct reports. */
  totalReports?: number
  /** employment.branchId resolved against the live Branch catalog (falls
   * back to the raw employment.workLocation text) — computed server-side
   * in page.tsx since that's where the Branch list is fetched, and handed
   * straight through to EmploymentTab. */
  resolvedWorkLocation: string
  /** Name of the employee's group, if any. */
  groupName?: string
  /** Annual leave entitlement broken down by the leave engine (server-side). */
  leaveEntitlement: LeaveEntitlementSummary
  /** Disciplinary measures on record for this employee (newest first). */
  disciplinaryActions: DisciplinaryActionView[]
}

const tabKeys = [
  "overview",
  "employment",
  "personal",
  "labourLaw",
  "leave",
  "discipline",
  "payroll",
  "documents",
  "education",
  "assets",
  "notes",
  "auditLog",
] as const

type TabKey = (typeof tabKeys)[number]

function isTabKey(value: string | null): value is TabKey {
  return tabKeys.includes(value as TabKey)
}

export function EmployeeProfileTabs({ profile, managerChain, totalReports, resolvedWorkLocation, groupName, leaveEntitlement, disciplinaryActions }: EmployeeProfileTabsProps) {
  const t = useTranslations("Employees.profile.tabs")
  const searchParams = useSearchParams()
  const requestedTab = searchParams.get("tab")

  // Deep-linked from the Employee Card quick actions (?tab=payroll,
  // ?tab=documents, ?tab=leave) — falls back to "overview" for a plain
  // profile visit or an unrecognized value.
  const [activeTab, setActiveTab] = useState<TabKey>(
    isTabKey(requestedTab) ? requestedTab : "overview"
  )

  useEffect(() => {
    if (isTabKey(requestedTab)) setActiveTab(requestedTab)
  }, [requestedTab])

  return (
    <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as TabKey)}>
      <div className="overflow-x-auto">
        <TabsList variant="line" className="w-max min-w-full justify-start border-b border-border">
          {tabKeys.map((key) => (
            <TabsTrigger key={key} value={key}>
              {t(key)}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>

      <TabsContent value="overview">
        <OverviewTab profile={profile} managerChain={managerChain} totalReports={totalReports} />
      </TabsContent>
      <TabsContent value="employment">
        <EmploymentTab profile={profile} resolvedWorkLocation={resolvedWorkLocation} groupName={groupName} />
      </TabsContent>
      <TabsContent value="personal">
        <PersonalTab profile={profile} />
      </TabsContent>
      <TabsContent value="labourLaw">
        <LabourLawTab profile={profile} leaveEntitlement={leaveEntitlement} />
      </TabsContent>
      <TabsContent value="leave">
        <LeaveTab profile={profile} />
      </TabsContent>
      <TabsContent value="discipline">
        <DisciplineTab employeeId={profile.id} actions={disciplinaryActions} />
      </TabsContent>
      <TabsContent value="payroll">
        <PayrollTab profile={profile} />
      </TabsContent>
      <TabsContent value="documents">
        <DocumentsTab profile={profile} />
      </TabsContent>
      <TabsContent value="education">
        <EducationTab profile={profile} />
      </TabsContent>
      <TabsContent value="assets">
        <AssetsTab profile={profile} />
      </TabsContent>
      <TabsContent value="notes">
        <NotesTab profile={profile} />
      </TabsContent>
      <TabsContent value="auditLog">
        <AuditLogTab profile={profile} />
      </TabsContent>
    </Tabs>
  )
}
