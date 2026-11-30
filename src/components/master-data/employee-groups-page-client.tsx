"use client"

import { useState, useTransition } from "react"
import { useTranslations } from "next-intl"
import type { ColumnDef } from "@tanstack/react-table"
import { AlertTriangle } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { MasterDataList, type MasterDataListLabels } from "@/components/master-data/master-data-list"
import { EmployeeGroupFormDialog } from "@/components/master-data/employee-group-form-dialog"
import { ConfirmDeleteDialog } from "@/components/master-data/confirm-delete-dialog"
import {
  deleteEmployeeGroupAction,
  saveEmployeeGroupAction,
  setEmployeeGroupActiveAction,
  type EmployeeGroupActionResult,
} from "@/app/[locale]/(app)/employee-groups/actions"
import type { EmployeeGroup, EmployeeGroupInput } from "@/repositories/employee-group-repository"

interface EmployeeGroupsPageClientProps {
  groups: EmployeeGroup[]
  activeCountByGroupId: Record<string, number>
  /** Active employees who belong to no group yet. */
  withoutGroup: number
}

export function EmployeeGroupsPageClient({ groups, activeCountByGroupId, withoutGroup }: EmployeeGroupsPageClientProps) {
  const t = useTranslations("Pages.employeeGroups")
  const tCommon = useTranslations("Common")
  const [isPending, startTransition] = useTransition()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<EmployeeGroup | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<EmployeeGroup | undefined>(undefined)
  const [blockedReason, setBlockedReason] = useState<string | null>(null)

  const labels: MasterDataListLabels = {
    searchPlaceholder: t("searchPlaceholder"),
    active: tCommon("active"),
    archived: tCommon("archived"),
    statusColumn: t("columnStatus"),
    actionsColumn: t("columnActions"),
    newButton: t("addTitle"),
    edit: tCommon("edit"),
    archive: tCommon("archive"),
    restore: tCommon("restore"),
    delete: tCommon("delete"),
    emptyTitle: t("emptyTitle"),
    emptyDescription: t("emptyDescription"),
  }

  const columns: ColumnDef<EmployeeGroup>[] = [
    {
      accessorKey: "name",
      header: t("columnName"),
      cell: ({ row }) => <span className="font-medium text-foreground">{row.original.name}</span>,
    },
    {
      id: "description",
      header: t("columnDescription"),
      cell: ({ row }) => row.original.description || "—",
    },
    {
      id: "employeeCount",
      header: t("columnEmployeeCount"),
      cell: ({ row }) => (
        <Badge variant="secondary" className="tabular-nums">
          {activeCountByGroupId[row.original.id] ?? 0}
        </Badge>
      ),
    },
  ]

  function message(result: EmployeeGroupActionResult) {
    return result.error === "duplicate-name" ? t("duplicateName") : tCommon("genericError")
  }

  function setActive(group: EmployeeGroup, active: boolean) {
    setError(null)
    startTransition(async () => {
      const result = await setEmployeeGroupActiveAction(group.id, active)
      if (!result.success) setError(message(result))
    })
  }

  function handleSubmit(input: EmployeeGroupInput) {
    setFormError(null)
    startTransition(async () => {
      const result = await saveEmployeeGroupAction(input, editing?.id)
      if (result.success) {
        setDialogOpen(false)
        setEditing(undefined)
      } else {
        setFormError(message(result))
      }
    })
  }

  function handleDeleteConfirm() {
    if (!deleting) return
    const group = deleting
    setBlockedReason(null)
    startTransition(async () => {
      const result = await deleteEmployeeGroupAction(group.id)
      if (result.success) {
        setDeleting(undefined)
      } else if (result.error === "in-use") {
        setBlockedReason(t("deleteBlocked", { name: group.name, employeeCount: result.employeeCount ?? 0 }))
      } else {
        setBlockedReason(tCommon("genericError"))
      }
    })
  }

  function openDialog(group?: EmployeeGroup) {
    setFormError(null)
    setEditing(group)
    setDialogOpen(true)
  }

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      {withoutGroup > 0 ? (
        <Alert>
          <AlertTriangle />
          <AlertDescription>{t("withoutGroup", { count: withoutGroup })}</AlertDescription>
        </Alert>
      ) : null}
      <MasterDataList
        records={groups}
        columns={columns}
        matchesSearch={(group, query) => group.name.toLocaleLowerCase("az").includes(query)}
        labels={labels}
        onNew={() => openDialog()}
        onEdit={(group) => openDialog(group)}
        onArchive={(group) => setActive(group, false)}
        onRestore={(group) => setActive(group, true)}
        onDelete={(group) => {
          setBlockedReason(null)
          setDeleting(group)
        }}
      />
      <EmployeeGroupFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        group={editing}
        onSubmit={handleSubmit}
        isSaving={isPending}
        error={formError}
      />
      <ConfirmDeleteDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => {
          if (!open) setDeleting(undefined)
        }}
        title={t("deleteConfirmTitle")}
        description={deleting ? t("deleteConfirmDescription", { name: deleting.name }) : ""}
        onConfirm={handleDeleteConfirm}
        isDeleting={isPending}
        blockedReason={blockedReason}
      />
    </div>
  )
}
