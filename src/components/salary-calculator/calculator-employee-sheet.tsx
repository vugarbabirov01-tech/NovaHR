"use client"

import { useState, useTransition } from "react"
import { useTranslations } from "next-intl"
import { useRouter } from "@/i18n/navigation"
import { AlertTriangle } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { saveEmployeeCalculatorInputAction } from "@/app/[locale]/(app)/salary-calculator/actions"
import type { CalculatorOverrides } from "@/lib/salary-calculator/calculate"
import type { CalculatorRow } from "@/lib/salary-calculator/rows"
import { formatCalculatorDate, formatCalculatorMoney } from "@/lib/salary-calculator/format"

const selectClass =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/30"

const NUMBER_FIELDS = ["tenureYears", "base", "stajCoefficient", "headcountCoefficient", "distinctionCoefficient", "recommended"] as const
type NumberField = (typeof NUMBER_FIELDS)[number]

interface Props {
  row: CalculatorRow | null
  onOpenChange: (open: boolean) => void
  canEdit: boolean
  categories: string[]
  departments: string[]
  licences: string[]
  distinctions: string[]
}

const money = formatCalculatorMoney

export function CalculatorEmployeeSheet({ row, onOpenChange, ...rest }: Props) {
  return (
    <Dialog open={row !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">{row ? <EmployeeForm key={row.employeeId} row={row} onDone={() => onOpenChange(false)} {...rest} /> : null}</DialogContent>
    </Dialog>
  )
}

function EmployeeForm({
  row,
  onDone,
  canEdit,
  categories,
  departments,
  licences,
  distinctions,
}: Omit<Props, "row" | "onOpenChange"> & { row: CalculatorRow; onDone: () => void }) {
  const t = useTranslations("SalaryCalculator")
  const router = useRouter()
  const o = row.overrides ?? {}
  const [licence, setLicence] = useState(row.licence ?? "")
  const [distinction, setDistinction] = useState(row.distinction ?? "")
  const [category, setCategory] = useState(o.category ?? "")
  const [department, setDepartment] = useState(o.coefficientDepartment ?? "")
  const [numbers, setNumbers] = useState<Record<NumberField, string>>(
    Object.fromEntries(NUMBER_FIELDS.map((f) => [f, o[f] === undefined ? "" : String(o[f])])) as Record<NumberField, string>
  )
  const [note, setNote] = useState(row.note ?? "")
  const [errors, setErrors] = useState<string[]>([])
  const [isPending, startTransition] = useTransition()
  const disabled = !canEdit || isPending
  const r = row.result

  function save(clear = false) {
    const overrides: CalculatorOverrides = {}
    if (!clear) {
      if (category) overrides.category = category
      if (department) overrides.coefficientDepartment = department
      for (const f of NUMBER_FIELDS) {
        const text = numbers[f].trim().replace(",", ".")
        if (text) overrides[f] = Number(text)
      }
    }
    const input = clear
      ? { licence: null, distinction: null, overrides: null, note: null }
      : { licence: licence || null, distinction: distinction || null, overrides: Object.keys(overrides).length ? overrides : null, note: note || null }
    startTransition(async () => {
      const result = await saveEmployeeCalculatorInputAction(row.employeeId, input)
      if (result.success) {
        router.refresh()
        onDone()
      } else setErrors(result.errors)
    })
  }

  const line = (label: string, value: string | number, hint?: string) => (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium tabular-nums">
        {value}
        {hint ? <span className="ml-1 text-xs font-normal text-muted-foreground">{hint}</span> : null}
      </span>
    </div>
  )

  return (
    <div className="flex flex-col gap-5">
      <DialogHeader className="pr-8">
        <DialogTitle className="text-lg">{row.fullName}</DialogTitle>
        <DialogDescription>
          {row.position || "—"} · {row.workLocation || "—"}
        </DialogDescription>
      </DialogHeader>

      <div className="grid items-start gap-5 md:grid-cols-2">

      <section className="rounded-lg border p-3 text-sm">
        <h3 className="mb-1 font-medium">{t("howCalculated")}</h3>
        {line(t("category"), r.category ?? t("noCategory"), row.positionCategory && r.category !== row.positionCategory ? t("fromPosition", { category: row.positionCategory }) : undefined)}
        {line(t("colCoefficientDepartment"), row.coefficientDepartment)}
        {line(t("colTenure"), row.tenureYears, row.tenureOverridden ? t("tenureManual") : t("sinceDate", { date: formatCalculatorDate(row.hireDate) }))}
        {line(t("colHeadcount"), row.headcount)}
        {line(t("colBase"), money(r.base))}
        {line(t("colStaj"), r.stajCoefficient)}
        {line(t("colHeadcountCoefficient"), r.headcountCoefficient)}
        {line(t("colDistinctionCoefficient"), r.distinctionCoefficient)}
        <div className="my-1 border-t" />
        {line(t("colRecommended"), money(r.recommended))}
        {line(t("colReal"), money(row.realSalary))}
        {line(t("colDifference"), row.difference === undefined ? "—" : `${row.difference > 0 ? "+" : ""}${money(row.difference)}`)}
        {r.warnings.length || row.leaderWithoutTeam || !row.hasManager ? (
          <ul className="mt-2 flex flex-col gap-1 text-xs text-destructive">
            {r.warnings.map((w) => (
              <li key={w} className="flex gap-1">
                <AlertTriangle className="size-3.5 shrink-0" /> {t(`warning.${w}`)}
              </li>
            ))}
            {row.leaderWithoutTeam ? (
              <li className="flex gap-1">
                <AlertTriangle className="size-3.5 shrink-0" /> {t("warning.leaderWithoutTeam")}
              </li>
            ) : null}
            {!row.hasManager ? <li className="text-muted-foreground">{t("warning.noManager")}</li> : null}
          </ul>
        ) : null}
      </section>

      <section className="flex flex-col gap-3 text-sm">
        <h3 className="font-medium">{t("employeeInputs")}</h3>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <Label>{t("colLicence")}</Label>
            <select className={selectClass} value={licence} disabled={disabled} onChange={(e) => setLicence(e.target.value)}>
              <option value="">—</option>
              {licences.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <Label>{t("colDistinction")}</Label>
            <select className={selectClass} value={distinction} disabled={disabled} onChange={(e) => setDistinction(e.target.value)}>
              <option value="">—</option>
              {distinctions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
        </div>

        <h3 className="mt-2 font-medium">{t("overridesTitle")}</h3>
        <p className="-mt-2 text-xs text-muted-foreground">{t("overridesHint")}</p>
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <Label>{t("category")}</Label>
            <select className={selectClass} value={category} disabled={disabled} onChange={(e) => setCategory(e.target.value)}>
              <option value="">{t("asRules")}</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <Label>{t("colCoefficientDepartment")}</Label>
            <select className={selectClass} value={department} disabled={disabled} onChange={(e) => setDepartment(e.target.value)}>
              <option value="">{t("asRules")}</option>
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          {NUMBER_FIELDS.map((f) => (
            <div key={f} className={`flex flex-col gap-1 ${f === "recommended" ? "col-span-2" : ""}`}>
              <Label>{t(`override.${f}`)}</Label>
              <Input
                inputMode={f === "tenureYears" ? "numeric" : "decimal"}
                className="h-8 tabular-nums"
                value={numbers[f]}
                placeholder={t("asRules")}
                disabled={disabled}
                onChange={(e) => setNumbers((n) => ({ ...n, [f]: e.target.value }))}
              />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-1">
          <Label>{t("colNote")}</Label>
          <Textarea rows={2} value={note} disabled={disabled} onChange={(e) => setNote(e.target.value)} placeholder={t("notePlaceholder")} />
        </div>

        {errors.length ? (
          <ul className="list-disc pl-5 text-xs text-destructive">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        ) : null}

        {canEdit ? (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={isPending} onClick={() => save()}>
              {t("save")}
            </Button>
            <Button size="sm" variant="outline" disabled={isPending || (!row.licence && !row.distinction && !row.overrides && !row.note)} onClick={() => save(true)}>
              {t("clearInputs")}
            </Button>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">{t("readOnly")}</p>
        )}
        <p className="text-xs text-muted-foreground">{t("noSalaryChangesShort")}</p>
      </section>
      </div>
    </div>
  )
}
