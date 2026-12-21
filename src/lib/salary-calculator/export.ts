/**
 * The recommendation table as an Excel workbook: one row per employee and a
 * summary by category, like the Excel calculator's own sheets. Money as
 * real numbers so Excel can sum it.
 */
import { getTranslations } from "next-intl/server"
import * as XLSX from "xlsx"

import type { CalculatorRow } from "./rows"

export async function buildCalculatorExport(rows: CalculatorRow[], locale: string): Promise<{ base64: string; fileName: string }> {
  const t = await getTranslations({ locale, namespace: "SalaryCalculator" })
  const warning = (r: CalculatorRow) =>
    [...r.result.warnings.map((w) => t(`warning.${w}`)), r.leaderWithoutTeam ? t("warning.leaderWithoutTeam") : null]
      .filter(Boolean)
      .join("; ")

  const header = [
    t("colEmployee"),
    t("colCode"),
    t("colGroup"),
    t("colLocation"),
    t("position"),
    t("category"),
    t("colCoefficientDepartment"),
    t("colTenure"),
    t("colHeadcount"),
    t("colLicence"),
    t("colDistinction"),
    t("colBase"),
    t("colStaj"),
    t("colHeadcountCoefficient"),
    t("colDistinctionCoefficient"),
    t("colReal"),
    t("colRecommended"),
    t("colDifference"),
    t("colOverride"),
    t("colNote"),
    t("colWarnings"),
  ]
  const body = rows.map((r) => [
    r.fullName,
    r.employeeId,
    r.groupName ?? "",
    r.workLocation,
    r.position,
    r.result.category ?? "",
    r.coefficientDepartment,
    r.tenureYears,
    r.headcount,
    r.licence ?? "",
    r.distinction ?? "",
    r.result.base ?? null,
    r.result.stajCoefficient,
    r.result.headcountCoefficient,
    r.result.distinctionCoefficient,
    r.realSalary,
    r.result.recommended ?? null,
    r.difference ?? null,
    r.result.overridden ? t("yes") : "",
    r.note ?? "",
    warning(r),
  ])
  const sum = (pick: (r: CalculatorRow) => number | null | undefined) => rows.reduce((s, r) => s + (pick(r) ?? 0), 0)
  body.push([t("totalRow", { count: rows.length }), "", "", "", "", "", "", "", "", "", "", "", "", "", "", sum((r) => r.realSalary), sum((r) => r.result.recommended), sum((r) => r.difference), "", "", ""])

  const sheet = XLSX.utils.aoa_to_sheet([header, ...body])
  sheet["!cols"] = [34, 12, 18, 18, 26, 18, 22, 8, 10, 8, 10, 10, 9, 9, 9, 11, 11, 11, 10, 30, 40].map((wch) => ({ wch }))
  sheet["!freeze"] = { xSplit: 1, ySplit: 1 }

  // Summary by category, like the Excel "Titul".
  const byCategory = new Map<string, { count: number; real: number; recommended: number; difference: number }>()
  for (const r of rows) {
    const key = r.result.category ?? t("noCategory")
    const g = byCategory.get(key) ?? { count: 0, real: 0, recommended: 0, difference: 0 }
    g.count += 1
    g.real += r.realSalary ?? 0
    g.recommended += r.result.recommended ?? 0
    g.difference += r.difference ?? 0
    byCategory.set(key, g)
  }
  const summary = XLSX.utils.aoa_to_sheet([
    [t("category"), t("people"), t("colReal"), t("colRecommended"), t("colDifference")],
    ...[...byCategory.entries()].sort((a, b) => b[1].count - a[1].count).map(([name, g]) => [name, g.count, g.real, g.recommended, g.difference]),
    [t("summaryTotal"), rows.length, sum((r) => r.realSalary), sum((r) => r.result.recommended), sum((r) => r.difference)],
  ])
  summary["!cols"] = [{ wch: 24 }, { wch: 8 }, { wch: 14 }, { wch: 14 }, { wch: 14 }]

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, sheet, t("sheetEmployees"))
  XLSX.utils.book_append_sheet(workbook, summary, t("sheetSummary"))
  const base64 = XLSX.write(workbook, { type: "base64", bookType: "xlsx" }) as string
  const today = new Date().toISOString().slice(0, 10)
  return { base64, fileName: `maas-kalkulyatoru-${today}.xlsx` }
}
