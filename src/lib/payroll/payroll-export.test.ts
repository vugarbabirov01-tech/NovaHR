import { describe, expect, it, vi } from "vitest"
import * as XLSX from "xlsx"

import { buildPayrollExportFile } from "@/lib/payroll/payroll-export"
import type { PayrollEmployeeRow } from "@/types/payroll"

// Translations need a request context; the keys themselves are enough here.
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }))

const row = (fullName: string, groupName: string, net: number) =>
  ({
    fullName,
    groupName,
    finCode: "TEST",
    company: "C",
    workLocation: "W",
    position: "P",
    grossSalary: net + 100,
    baseSalary: net,
    additions: 0,
    deductions: 0,
    netAmount: net,
    status: "DRAFT",
  }) as PayrollEmployeeRow

describe("payroll export", () => {
  it("has a group column, lined-up totals and a sheet per group totals", async () => {
    const file = await buildPayrollExportFile([row("A", "Parklar", 700), row("B", "Parklar 2", 800)], 2026, 11, "az")
    const book = XLSX.read(file.base64, { type: "base64" })
    const [month, summary] = book.SheetNames.map((name) =>
      XLSX.utils.sheet_to_json<unknown[]>(book.Sheets[name], { header: 1, defval: "" })
    )
    const column = (name: string) => month[0].indexOf(name)

    expect(month[1][column("columnGroup")]).toBe("Parklar")
    expect(month[3][column("columnGross")]).toBe(1700)
    expect(month[3][column("columnPayable")]).toBe(1500)
    expect(summary.slice(1).map((r) => [r[0], r[1], r[6]])).toEqual([
      ["Parklar", 1, 700],
      ["Parklar 2", 1, 800],
      ["summaryTotal", 2, 1500],
    ])
    expect(file.fileName).toBe("payroll-2026-11.xlsx")
  })

  it("names the file after the chosen group", async () => {
    const file = await buildPayrollExportFile([row("A", "Şəhər Parkları 2", 1)], 2026, 11, "az", "Şəhər Parkları 2")
    expect(file.fileName).toBe("payroll-2026-11-Şəhər-Parkları-2.xlsx")
  })
})
