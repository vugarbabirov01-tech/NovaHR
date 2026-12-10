import { describe, expect, it } from "vitest"

import {
  allowedRouteHrefs,
  canSeeSalary,
  computeScope,
  filterEmployeesByScope,
  redactSalary,
  ruleAllows,
  scopeAllowsBranch,
  type RoleGrant,
} from "@/lib/auth/access-scope"
import { restrictAttendanceToLocations } from "@/lib/attendance-scope"
import type { AttendanceTenantSummary } from "@/types/integrations/attendance"

const tabelci = (branchId: string): RoleGrant => ({ key: "TABELCI", scopeType: "BRANCH", scopeId: branchId })
const hrAdmin: RoleGrant = { key: "HR_ADMIN", scopeType: "GLOBAL", scopeId: null }

describe("computeScope", () => {
  it("gives a tabelçi only the branch they are assigned to", () => {
    const scope = computeScope([tabelci("b1")], "EMPLOYEES_VIEW")
    expect(scope).toMatchObject({ granted: true, all: false, branchIds: ["b1"] })
  })

  it("unions several branch assignments", () => {
    const scope = computeScope([tabelci("b1"), tabelci("b2")], "LEAVE_VIEW")
    expect(scope.branchIds.sort()).toEqual(["b1", "b2"])
  })

  it("does not grant what the role lacks (tabelçi has no payroll or reports)", () => {
    expect(computeScope([tabelci("b1")], "PAYROLL_VIEW_PERIODS").granted).toBe(false)
    expect(computeScope([tabelci("b1")], "REPORTS_VIEW").granted).toBe(false)
    expect(computeScope([tabelci("b1")], "EMPLOYEES_EDIT").granted).toBe(false)
  })

  it("a GLOBAL grant on any role wins", () => {
    expect(computeScope([tabelci("b1"), hrAdmin], "EMPLOYEES_VIEW").all).toBe(true)
  })

  it("ignores unknown roles and branch rows without an id", () => {
    const scope = computeScope(
      [{ key: "NOPE", scopeType: "GLOBAL", scopeId: null }, { key: "TABELCI", scopeType: "BRANCH", scopeId: null }],
      "EMPLOYEES_VIEW"
    )
    expect(scope).toMatchObject({ granted: true, all: false, branchIds: [] })
    expect(ruleAllows(scope, { permission: "EMPLOYEES_VIEW" })).toBe(false)
  })
})

describe("employee filtering", () => {
  const people = [
    { id: "1", employment: { branchId: "b1" } },
    { id: "2", employment: { branchId: "b2" } },
    { id: "3", employment: {} },
  ]

  it("a tabelçi sees only their branch's employees, never unassigned ones", () => {
    const scope = computeScope([tabelci("b1")], "EMPLOYEES_VIEW")
    expect(filterEmployeesByScope(scope, people).map((p) => p.id)).toEqual(["1"])
    expect(scopeAllowsBranch(scope, undefined)).toBe(false)
  })

  it("global scope sees everyone; no permission sees no one", () => {
    expect(filterEmployeesByScope(computeScope([hrAdmin], "EMPLOYEES_VIEW"), people)).toHaveLength(3)
    expect(filterEmployeesByScope(computeScope([tabelci("b1")], "PAYROLL_EDIT"), people)).toHaveLength(0)
  })
})

describe("page rules", () => {
  it("shows a tabelçi only employees, leave and attendance", () => {
    expect(allowedRouteHrefs([tabelci("b1")]).sort()).toEqual(["/attendance", "/employees", "/leave"])
  })

  it("a whole-organization rule refuses a branch-scoped user", () => {
    const scope = computeScope([tabelci("b1")], "EMPLOYEES_VIEW")
    expect(ruleAllows(scope, { permission: "EMPLOYEES_VIEW", wholeOrganization: true })).toBe(false)
    expect(ruleAllows(scope, { permission: "EMPLOYEES_VIEW" })).toBe(true)
  })

  it("only the Super Admin reaches /settings", () => {
    expect(allowedRouteHrefs([hrAdmin])).not.toContain("/settings")
    expect(allowedRouteHrefs([{ key: "SUPER_ADMIN", scopeType: "GLOBAL", scopeId: null }])).toContain("/settings")
  })
})

describe("salary visibility", () => {
  const profile = {
    payroll: { bankName: "B", bankAccountNumber: "123", baseSalary: 700, grossSalary: 900, bonus: 5, allowances: [{}], compensationNotes: "n", salaryEffectiveDate: "2026-01-01" },
    employment: { history: [{ type: "salary-change" }, { type: "promotion" }] },
  }

  it("hides salary from read-only roles but not from HR operators", () => {
    expect(canSeeSalary([tabelci("b1")])).toBe(false)
    expect(canSeeSalary([{ key: "AUDITOR", scopeType: "GLOBAL", scopeId: null }])).toBe(false)
    expect(canSeeSalary([hrAdmin])).toBe(true)
    expect(canSeeSalary([{ key: "PAYROLL_SPECIALIST", scopeType: "GLOBAL", scopeId: null }])).toBe(true)
  })

  it("redactSalary blanks every figure and salary-change history, leaving the original intact", () => {
    const out = redactSalary(profile)
    expect(out.payroll).toMatchObject({ baseSalary: 0, bonus: 0, bankName: "", bankAccountNumber: "", allowances: [] })
    expect(out.payroll.grossSalary).toBeUndefined()
    expect(out.employment.history).toEqual([{ type: "promotion" }])
    expect(profile.payroll.baseSalary).toBe(700)
  })
})

describe("attendance restriction", () => {
  const summary: AttendanceTenantSummary = {
    tenantKey: "baki",
    companyLabel: "x",
    available: true,
    totalCheckIns: 3,
    totalCheckOuts: 1,
    lateCount: 1,
    absentCount: 1,
    stillAtWorkCount: 1,
    rows: [
      { employeeId: "a", employeeName: "A", locationName: "Şəhər Parkı  1", position: null, status: "Late", checkInAt: "08:10", checkOutAt: null },
      { employeeId: "b", employeeName: "B", locationName: "Başqa obyekt", position: null, status: "Incomplete", checkInAt: "08:00", checkOutAt: null },
      { employeeId: "c", employeeName: "C", locationName: "başqa obyekt", position: null, status: "Absent", checkInAt: null, checkOutAt: null },
    ],
  }

  it("keeps matching rows (case/space-insensitive) and recomputes counts", () => {
    const out = restrictAttendanceToLocations(summary, ["şəhər parkı 1"])
    expect(out.rows.map((r) => r.employeeId)).toEqual(["a"])
    expect(out).toMatchObject({ totalCheckIns: 1, totalCheckOuts: 0, lateCount: 1, absentCount: 0, stillAtWorkCount: 0 })
  })

  it("shows nothing when no location matches", () => {
    expect(restrictAttendanceToLocations(summary, []).rows).toEqual([])
  })
})
