"use client"

import { useTranslations } from "next-intl"

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useRouter } from "@/i18n/navigation"
import { payrollHref } from "@/lib/payroll/payroll-href"
import { ALL_VALUE, NO_GROUP_VALUE } from "@/types/employee-filters"

interface PayrollGroupSelectProps {
  year: number
  month: number
  value: string
  groups: { id: string; name: string; count: number }[]
  totalCount: number
  withoutGroupCount: number
}

/** Chooses the whole month or one employee group; the choice lives in the URL. */
export function PayrollGroupSelect({ year, month, value, groups, totalCount, withoutGroupCount }: PayrollGroupSelectProps) {
  const t = useTranslations("Payroll")
  const router = useRouter()

  return (
    <Select value={value} onValueChange={(next) => router.push(payrollHref(year, month, next ?? ALL_VALUE))}>
      <SelectTrigger size="sm" className="w-60" aria-label={t("groupFilter")}>
        <SelectValue>
          {(selected: string) => {
            if (selected === ALL_VALUE) return t("allGroups")
            if (selected === NO_GROUP_VALUE) return t("noGroup")
            return groups.find((group) => group.id === selected)?.name ?? selected
          }}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={ALL_VALUE}>
          {t("allGroups")} ({totalCount})
        </SelectItem>
        {groups.map((group) => (
          <SelectItem key={group.id} value={group.id}>
            {group.name} ({group.count})
          </SelectItem>
        ))}
        {withoutGroupCount > 0 || value === NO_GROUP_VALUE ? (
          <SelectItem value={NO_GROUP_VALUE}>
            {t("noGroup")} ({withoutGroupCount})
          </SelectItem>
        ) : null}
      </SelectContent>
    </Select>
  )
}
