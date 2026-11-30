import { getTranslations } from "next-intl/server"
import * as XLSX from "xlsx"

import type { PayrollEmployeeRow } from "@/types/payroll"
import { summarizeByGroup } from "@/lib/payroll/group-summary"

export interface BuiltPayrollExportFile {
  base64: string
  fileName: string
}

/**
 * One sheet, one row per employee, money as real numbers (so Excel can sum
 * and format them) plus a bold-less totals row at the bottom. Mirrors the
 * on-screen table, with the columns the screen keeps in the sub-line
 * (FİN, company, work location, position) spelled out.
 */
export async function buildPayrollExportFile(
  rows: PayrollEmployeeRow[],
  year: number,
  month: number,
  locale: string,
  /** Set when the export is limited to one group. */
  groupName?: string
): Promise<BuiltPayrollExportFile> {
  const t = await getTranslations({ locale, namespace: "Payroll" })
  const tStatus = await getTranslations({ locale, namespace: "Payroll.status" })

  const header = [
    t("columnEmployee"),
    t("columnFin"),
    t("columnGroup"),
    t("columnCompany"),
    t("columnWorkLocation"),
    t("columnPosition"),
    t("columnPaidDays"),
    t("columnGross"),
    t("columnNet"),
    t("columnAdditions"),
    t("columnDeductions"),
    t("columnPayable"),
    t("columnStatus"),
  ]

  const body: (string | number | null)[][] = rows.map((row) => [
    row.fullName,
    row.finCode,
    row.groupName ?? "",
    row.company,
    row.workLocation,
    row.position,
    row.partMonth ? `${row.partMonth.paidDays} / ${row.partMonth.workingDays}` : "",
    row.grossSalary ?? null,
    row.baseSalary,
    row.additions,
    row.deductions,
    row.netAmount,
    tStatus(row.status),
  ])

  const sum = (pick: (row: PayrollEmployeeRow) => number) => rows.reduce((total, row) => total + pick(row), 0)
  body.push([
    t("footerTotal", { count: rows.length }),
    "",
    "",
    "",
    "",
    "",
    "",
    sum((r) => r.grossSalary ?? 0),
    sum((r) => r.baseSalary),
    sum((r) => r.additions),
    sum((r) => r.deductions),
    sum((r) => r.netAmount),
    "",
  ])

  const sheet = XLSX.utils.aoa_to_sheet([header, ...body])
  sheet["!cols"] = [{ wch: 34 }, { wch: 10 }, { wch: 20 }, { wch: 26 }, { wch: 26 }, { wch: 24 }, { wch: 12 }, { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 14 }]
  sheet["!freeze"] = { xSplit: 0, ySplit: 1 }

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, sheet, `${year}-${String(month).padStart(2, "0")}`)

  const summary = summarizeByGroup(rows, t("withoutGroup"))
  const summarySheet = XLSX.utils.aoa_to_sheet([
    [t("columnGroup"), t("kpiEmployeeCount"), t("columnGross"), t("columnNet"), t("columnAdditions"), t("columnDeductions"), t("columnPayable")],
    ...[...summary.groups, { ...summary.total, name: t("summaryTotal") }].map((g) => [
      g.name,
      g.count,
      g.gross,
      g.net,
      g.additions,
      g.deductions,
      g.payable,
    ]),
  ])
  summarySheet["!cols"] = [{ wch: 28 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 12 }, { wch: 12 }, { wch: 16 }]
  XLSX.utils.book_append_sheet(workbook, summarySheet, t("summarySheet"))
  const base64 = XLSX.write(workbook, { type: "base64", bookType: "xlsx" }) as string
  const suffix = groupName ? `-${groupName.replace(/[\\/:*?"<>|]+/g, "").trim().replace(/\s+/g, "-")}` : ""
  return { base64, fileName: `payroll-${year}-${String(month).padStart(2, "0")}${suffix}.xlsx` }
}
