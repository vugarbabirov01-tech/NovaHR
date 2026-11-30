"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { AlertTriangle, Loader2 } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Field } from "@/components/common/field"
import type { EmployeeGroup, EmployeeGroupInput } from "@/repositories/employee-group-repository"

interface EmployeeGroupFormDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (input: EmployeeGroupInput) => void
  isSaving?: boolean
  group?: EmployeeGroup
  error?: string | null
}

export function EmployeeGroupFormDialog({
  open,
  onOpenChange,
  onSubmit,
  isSaving,
  group,
  error,
}: EmployeeGroupFormDialogProps) {
  const t = useTranslations("Pages.employeeGroups")
  const tCommon = useTranslations("Common")
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")

  useEffect(() => {
    if (!open) return
    setName(group?.name ?? "")
    setDescription(group?.description ?? "")
  }, [open, group])

  function handleSave() {
    if (!name.trim()) return
    onSubmit({ name: name.trim(), description: description.trim() || undefined })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{group ? t("editTitle") : t("addTitle")}</DialogTitle>
          <DialogDescription>{group ? t("editDescription") : t("addDescription")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          {error ? (
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          ) : null}
          <Field label={t("fieldName")} htmlFor="groupFormName" required>
            <Input id="groupFormName" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} autoFocus />
          </Field>
          <Field label={t("fieldDescription")} htmlFor="groupFormDescription">
            <Textarea
              id="groupFormDescription"
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Field>
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" disabled={isSaving} />}>{tCommon("cancel")}</DialogClose>
          <Button onClick={handleSave} disabled={!name.trim() || isSaving}>
            {isSaving ? <Loader2 className="size-4 animate-spin" strokeWidth={1.75} /> : null}
            {tCommon("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
