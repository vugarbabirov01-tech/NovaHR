"use client"

import { useMemo, useState, useTransition } from "react"
import { useTranslations } from "next-intl"
import { AlertTriangle, Banknote, Download, PencilLine, Sparkles, TrendingUp, Users } from "lucide-react"

import { KpiCard } from "@/components/common/kpi-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { exportCalculatorAction } from "@/app/[locale]/(app)/salary-calculator/actions"
import { CalculatorEmployeeSheet } from "@/components/salary-calculator/calculator-employee-sheet"
import type { CalculatorRow } from "@/lib/salary-calculator/rows"
import { summarizeCalculatorRows } from "@/lib/salary-calculator/rows"
import { formatCalculatorMoney } from "@/lib/salary-calculator/format"

const PAGE_SIZE = 100
const selectClass =
  "h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"

type Issue = "all" | "noCategory" | "leaderWithoutTeam" | "noManager" | "overridden" | "aboveMaximum" | "raise" | "cut" | "equal"

interface Props {
  rows: CalculatorRow[]
  groups: { id: string; name: string }[]
  /** Sorted on the server: browsers and Node order "İ" differently. */
  locations: string[]
  categories: string[]
  departments: string[]
  licences: string[]
  distinctions: string[]
  canEdit: boolean
  locale: string
}

const money = formatCalculatorMoney

function downloadBase64Xlsx(base64: string, fileName: string) {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }))
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

function hasNoCategory(r: CalculatorRow) {
  return r.result.warnings.includes("noCategory") || r.result.warnings.includes("unknownCategory")
}

function matchesIssue(r: CalculatorRow, issue: Issue): boolean {
  switch (issue) {
    case "all":
      return true
    case "noCategory":
      return hasNoCategory(r)
    case "leaderWithoutTeam":
      return r.leaderWithoutTeam
    case "noManager":
      return !r.hasManager
    case "overridden":
      return r.result.overridden
    case "aboveMaximum":
      return r.result.warnings.includes("aboveMaximum")
    case "raise":
      return (r.difference ?? 0) > 0
    case "cut":
      return (r.difference ?? 0) < 0
    case "equal":
      return r.difference === 0
  }
}

export function CalculatorReportClient({ rows, groups, locations, categories, departments, licences, distinctions, canEdit, locale }: Props) {
  const t = useTranslations("SalaryCalculator")
  const [search, setSearch] = useState("")
  const [group, setGroup] = useState("")
  const [location, setLocation] = useState("")
  const [category, setCategory] = useState("")
  const [issue, setIssue] = useState<Issue>("all")
  const [page, setPage] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isExporting, startExport] = useTransition()

  const filtered = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase("az")
    return rows.filter(
      (r) =>
        (!needle || r.fullName.toLocaleLowerCase("az").includes(needle) || r.position.toLocaleLowerCase("az").includes(needle) || r.employeeId.toLowerCase().includes(needle)) &&
        (!group || (group === "-" ? !r.groupId : r.groupId === group)) &&
        (!location || r.workLocation === location) &&
        (!category || (category === "-" ? hasNoCategory(r) : r.result.category === category)) &&
        matchesIssue(r, issue)
    )
  }, [rows, search, group, location, category, issue])
  const totals = useMemo(() => summarizeCalculatorRows(filtered), [filtered])
  const allTotals = useMemo(() => summarizeCalculatorRows(rows), [rows])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pageCount - 1)
  const visible = filtered.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)
  const selected = selectedId ? rows.find((r) => r.employeeId === selectedId) ?? null : null

  const resetPage = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setPage(0)
  }

  function exportExcel() {
    startExport(async () => {
      const ids = filtered.length === rows.length ? undefined : filtered.map((r) => r.employeeId)
      const result = await exportCalculatorAction(locale, ids)
      if (result.success) downloadBase64Xlsx(result.data.base64, result.data.fileName)
    })
  }

  const issueChips: { key: Issue; count: number }[] = [
    { key: "noCategory", count: allTotals.withoutCategory },
    { key: "leaderWithoutTeam", count: allTotals.leadersWithoutTeam },
    { key: "noManager", count: allTotals.withoutManager },
    { key: "overridden", count: allTotals.overridden },
  ]

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-2 rounded-lg border bg-card p-3 text-sm text-muted-foreground">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        <span>{t("reportNotice")}</span>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label={t("kpiEmployees")} value={String(totals.count)} icon={Users} tooltip={t("kpiEmployeesHint", { count: totals.withRecommendation })} />
        <KpiCard label={t("kpiReal")} value={money(Math.round(totals.real))} icon={Banknote} />
        <KpiCard label={t("kpiRecommended")} value={money(Math.round(totals.recommended))} icon={Sparkles} />
        <KpiCard label={t("kpiDifference")} value={`${totals.difference > 0 ? "+" : ""}${money(Math.round(totals.difference))}`} icon={TrendingUp} tooltip={t("kpiDifferenceHint")} />
      </div>

      <div className="flex flex-wrap gap-2">
        {issueChips.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => resetPage(setIssue)(issue === c.key ? "all" : c.key)}
            className={`rounded-full border px-3 py-1 text-xs transition-colors ${issue === c.key ? "border-primary bg-primary/10 text-primary" : "hover:bg-muted"}`}
          >
            {t(`issue.${c.key}`)} <span className="font-semibold tabular-nums">{c.count}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input className="h-8 w-64" placeholder={t("searchPlaceholder")} value={search} onChange={(e) => resetPage(setSearch)(e.target.value)} />
        <select className={selectClass} value={group} onChange={(e) => resetPage(setGroup)(e.target.value)} aria-label={t("colGroup")}>
          <option value="">{t("allGroups")}</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
          <option value="-">{t("noGroup")}</option>
        </select>
        <select className={selectClass} value={location} onChange={(e) => resetPage(setLocation)(e.target.value)} aria-label={t("colLocation")}>
          <option value="">{t("allLocations")}</option>
          {locations.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        <select className={selectClass} value={category} onChange={(e) => resetPage(setCategory)(e.target.value)} aria-label={t("category")}>
          <option value="">{t("allCategories")}</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
          <option value="-">{t("noCategory")}</option>
        </select>
        <select className={selectClass} value={issue} onChange={(e) => resetPage(setIssue)(e.target.value as Issue)} aria-label={t("issueFilter")}>
          {(["all", "raise", "cut", "equal", "aboveMaximum", "noCategory", "leaderWithoutTeam", "noManager", "overridden"] as Issue[]).map((k) => (
            <option key={k} value={k}>
              {t(`issue.${k}`)}
            </option>
          ))}
        </select>
        <div className="ml-auto">
          <Button variant="outline" size="sm" disabled={isExporting || filtered.length === 0} onClick={exportExcel}>
            <Download /> {t("exportExcel")}
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border">
        <Table className="min-w-[880px] table-fixed [&_td]:py-2.5 [&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4">
          <TableHeader>
            <TableRow>
              <TableHead className="w-[27%]">{t("colEmployeePosition")}</TableHead>
              <TableHead className="w-[13%]">{t("category")}</TableHead>
              <TableHead className="w-[6%] text-right">{t("colTenureShort")}</TableHead>
              <TableHead className="w-[6%] text-right">{t("colHeadcountShort")}</TableHead>
              <TableHead className="w-[8%] text-right">{t("colBase")}</TableHead>
              <TableHead className="w-[11%] text-right">{t("colCoefficients")}</TableHead>
              <TableHead className="w-[10%] text-right">{t("colReal")}</TableHead>
              <TableHead className="w-[10%] text-right">{t("colRecommended")}</TableHead>
              <TableHead className="w-[9%] text-right">{t("colDifference")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {visible.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="py-10 text-center text-muted-foreground">
                  {t("emptyFiltered")}
                </TableCell>
              </TableRow>
            ) : (
              visible.map((r) => {
                const warn = hasNoCategory(r) || r.leaderWithoutTeam || r.result.warnings.length > 0
                return (
                  <TableRow key={r.employeeId} className="cursor-pointer" onClick={() => setSelectedId(r.employeeId)}>
                    <TableCell>
                      <div className="flex min-w-0 items-center gap-1.5 font-medium">
                        {r.fullName}
                        {r.result.overridden ? <PencilLine className="size-3.5 text-amber-600" aria-label={t("colOverride")} /> : null}
                        {warn ? <AlertTriangle className="size-3.5 text-destructive" aria-label={t("colWarnings")} /> : null}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {r.position || "—"} · {r.workLocation || "—"}
                      </div>
                    </TableCell>
                    <TableCell>{r.result.category ? <Badge variant="secondary" className="max-w-full truncate">{r.result.category}</Badge> : <Badge variant="destructive">{t("noCategory")}</Badge>}</TableCell>
                    <TableCell className={`text-right tabular-nums ${r.tenureOverridden ? "text-amber-600" : ""}`} title={r.tenureOverridden ? t("tenureManual") : undefined}>{r.tenureYears}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.headcount || "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{money(r.result.base)}</TableCell>
                    <TableCell className="text-right text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                      {r.result.stajCoefficient} · {r.result.headcountCoefficient} · {r.result.distinctionCoefficient}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{money(r.realSalary)}</TableCell>
                    <TableCell className="text-right font-medium tabular-nums">{money(r.result.recommended)}</TableCell>
                    <TableCell
                      className={`text-right tabular-nums ${r.difference === undefined ? "" : r.difference > 0 ? "text-emerald-600" : r.difference < 0 ? "text-destructive" : "text-muted-foreground"}`}
                    >
                      {r.difference === undefined ? "—" : `${r.difference > 0 ? "+" : ""}${money(r.difference)}`}
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={6}>{t("totalRow", { count: filtered.length })}</TableCell>
              <TableCell className="text-right tabular-nums">{money(totals.real)}</TableCell>
              <TableCell className="text-right tabular-nums">{money(totals.recommended)}</TableCell>
              <TableCell className="text-right tabular-nums">{`${totals.difference > 0 ? "+" : ""}${money(totals.difference)}`}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>{t("coefficientsLegend")}</span>
        {pageCount > 1 ? (
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" disabled={current === 0} onClick={() => setPage(current - 1)}>
              ‹
            </Button>
            <span className="tabular-nums">{t("pageOf", { page: current + 1, pages: pageCount })}</span>
            <Button variant="outline" size="sm" disabled={current >= pageCount - 1} onClick={() => setPage(current + 1)}>
              ›
            </Button>
          </div>
        ) : null}
      </div>

      <CalculatorEmployeeSheet
        row={selected}
        onOpenChange={(open) => !open && setSelectedId(null)}
        canEdit={canEdit}
        categories={categories}
        departments={departments}
        licences={licences}
        distinctions={distinctions}
      />
    </div>
  )
}
