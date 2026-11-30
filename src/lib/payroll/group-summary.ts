import { roundMoney } from "@/lib/payroll/proration"
import type { PayrollEmployeeRow } from "@/types/payroll"

export interface GroupTotals {
  name: string
  count: number
  gross: number
  net: number
  additions: number
  deductions: number
  payable: number
}

function totals(name: string, rows: PayrollEmployeeRow[]): GroupTotals {
  const sum = (pick: (row: PayrollEmployeeRow) => number) => roundMoney(rows.reduce((total, row) => total + pick(row), 0))
  return {
    name,
    count: rows.length,
    gross: sum((r) => r.grossSalary ?? 0),
    net: sum((r) => r.baseSalary),
    additions: sum((r) => r.additions),
    deductions: sum((r) => r.deductions),
    payable: sum((r) => r.netAmount),
  }
}

/** One line per group (by name, those without a group last) and the overall total. */
export function summarizeByGroup(
  rows: PayrollEmployeeRow[],
  withoutGroupName: string
): { groups: GroupTotals[]; total: GroupTotals } {
  const byName = new Map<string | undefined, PayrollEmployeeRow[]>()
  for (const row of rows) byName.set(row.groupName, [...(byName.get(row.groupName) ?? []), row])
  const groups = [...byName.entries()]
    .sort(([a], [b]) => (a === undefined ? 1 : b === undefined ? -1 : a.localeCompare(b, "az")))
    .map(([name, members]) => totals(name ?? withoutGroupName, members))
  return { groups, total: totals("", rows) }
}
