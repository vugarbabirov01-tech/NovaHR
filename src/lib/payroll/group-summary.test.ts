import { describe, expect, it } from "vitest"

import { summarizeByGroup } from "@/lib/payroll/group-summary"
import { payrollHref } from "@/lib/payroll/payroll-href"
import { ALL_VALUE } from "@/types/employee-filters"
import type { PayrollEmployeeRow } from "@/types/payroll"

const row = (groupName: string | undefined, net: number, gross?: number) =>
  ({ groupName, baseSalary: net, grossSalary: gross, additions: 0, deductions: 0, netAmount: net }) as PayrollEmployeeRow

describe("summarizeByGroup", () => {
  it("totals each group, those without one last, and everything together", () => {
    const { groups, total } = summarizeByGroup(
      [row("Parklar 2", 0.1, 1), row(undefined, 5), row("Parklar", 0.2, 2), row("Parklar 2", 0.2)],
      "Qrupsuz"
    )
    expect(groups.map((g) => [g.name, g.count, g.payable, g.gross])).toEqual([
      ["Parklar", 1, 0.2, 2],
      ["Parklar 2", 2, 0.3, 1],
      ["Qrupsuz", 1, 5, 0],
    ])
    expect(total).toMatchObject({ count: 4, payable: 5.5, gross: 3 })
  })
})

describe("payrollHref", () => {
  it("keeps a chosen group in the address", () => {
    expect(payrollHref(2026, 9, ALL_VALUE)).toBe("/payroll?year=2026&month=09")
    expect(payrollHref(2026, 11, "abc")).toBe("/payroll?year=2026&month=11&group=abc")
  })
})
