import { describe, expect, it } from "vitest"

import { DEFAULT_SALARY_CALCULATOR_CONFIG as config } from "@/lib/salary-calculator/config"
import { buildCalculatorRows, summarizeCalculatorRows } from "@/lib/salary-calculator/rows"
import type { EmployeeProfile } from "@/types/employee-profile"

const asOf = new Date("2026-12-21T00:00:00Z")

function employee(
  id: string,
  position: string,
  options: { hireDate?: string; managerId?: string; salary?: number; status?: string; department?: string; actualStartDate?: string } = {}
): EmployeeProfile {
  return {
    id,
    employmentStatus: options.status ?? "active",
    personal: { firstName: id, lastName: "Test", fatherName: "" },
    employment: {
      position,
      department: options.department ?? "Yaşıllıq",
      hireDate: options.hireDate ?? "2020-01-01",
      actualStartDate: options.actualStartDate,
      managerId: options.managerId,
      workLocation: "Baza",
      branch: "Baza",
    },
    payroll: { baseSalary: options.salary ?? 700 },
  } as unknown as EmployeeProfile
}

const staff = [
  employee("m", "Menecer", { hireDate: "2021-06-01", salary: 1200 }),
  employee("b", "Briqadir", { hireDate: "2019-01-01", managerId: "m", salary: 900 }),
  employee("w1", "Bağban", { hireDate: "2024-03-01", managerId: "b" }),
  employee("w2", "Bağban", { hireDate: "2026-09-01", managerId: "b", salary: 650 }),
  employee("x", "Bağban", { managerId: "b", status: "terminated" }),
  employee("s", "Satıcı"),
]

describe("calculator rows from Nova data", () => {
  const rows = buildCalculatorRows(staff, config, [], asOf)
  const byId = Object.fromEntries(rows.map((r) => [r.employeeId, r]))

  it("covers active employees only", () => {
    expect(rows.map((r) => r.employeeId).sort()).toEqual(["b", "m", "s", "w1", "w2"])
  })

  it("derives service, headcount and category from Nova", () => {
    expect(byId.m).toMatchObject({ tenureYears: 5, headcount: 3, positionCategory: "Menecer" })
    expect(byId.b).toMatchObject({ tenureYears: 7, headcount: 2, positionCategory: "Briqadir" })
    expect(byId.w2).toMatchObject({ tenureYears: 0, headcount: 0 })
  })

  it("recommends by the rules and compares with the real salary", () => {
    // Menecer: 1000 + staj 5y (1.05) + 3 people (1.1) = 1150
    expect(byId.m.result.recommended).toBe(1150)
    expect(byId.m.difference).toBe(-50)
    // Briqadir: 800 + staj 7y (1.15) + 2 people (1.1) = 1000
    expect(byId.b.result.recommended).toBe(1000)
    // New worker: 650; 2-year worker: 700 × 1.05
    expect(byId.w2.result.recommended).toBe(650)
    expect(byId.w1.result.recommended).toBe(735)
  })

  it("flags what needs attention", () => {
    expect(byId.s.result.warnings).toContain("noCategory")
    expect(byId.s.result.recommended).toBeUndefined()
    expect(byId.m.hasManager).toBe(false)
    const totals = summarizeCalculatorRows(rows)
    expect(totals).toMatchObject({ count: 5, withRecommendation: 4, withoutCategory: 1, withoutManager: 2, overridden: 0 })
    expect(totals.recommended).toBe(1150 + 1000 + 735 + 650)
  })

  it("applies stored inputs and the service source setting", () => {
    const withInput = buildCalculatorRows(
      staff,
      config,
      [{ employeeId: "w1", licence: null, distinction: "F9", overrides: { stajCoefficient: 1 }, note: "x" }],
      asOf
    )
    expect(withInput.find((r) => r.employeeId === "w1")?.result).toMatchObject({ recommended: 735, overridden: true }) // 700 × F9 1.05
    const actual = buildCalculatorRows([employee("a", "Bağban", { hireDate: "2025-01-01", actualStartDate: "2015" })], { ...config, tenureFrom: "actualStart" }, [], asOf)
    expect(actual[0].tenureYears).toBe(11)
  })

  it("uses the actual staj HR typed for one employee instead of the hire date", () => {
    const rows = buildCalculatorRows(staff, config, [{ employeeId: "w2", licence: null, distinction: null, overrides: { tenureYears: 8 }, note: null }], asOf)
    const w2 = rows.find((r) => r.employeeId === "w2")!
    expect(w2).toMatchObject({ tenureYears: 8, tenureOverridden: true })
    // 8 years: no longer the 650 new-worker base; 700 × İşçi staj band 1.2
    expect(w2.result.recommended).toBe(840)
    expect(rows.find((r) => r.employeeId === "w1")?.tenureOverridden).toBe(false)
  })
})
