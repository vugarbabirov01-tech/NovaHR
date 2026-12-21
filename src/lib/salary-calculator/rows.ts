/**
 * One recommendation row per active employee, from Nova's own data:
 * service from the hire date, headcount from the manager tree, category
 * from the position, coefficient department from the rules. Reads only.
 */
import { getFullLegalName } from "@/lib/employees"
import { companyStart } from "@/lib/experience/work-experience"
import type { EmployeeProfile } from "@/types/employee-profile"

import {
  calculateRecommendation,
  categoryForPosition,
  coefficientDepartmentFor,
  countSubordinates,
  findCategory,
  wholeYearsOfService,
  type CalculationResult,
  type CalculatorOverrides,
} from "./calculate"
import type { SalaryCalculatorConfig } from "./config"

export interface CalculatorEmployeeInput {
  employeeId: string
  licence: string | null
  distinction: string | null
  overrides: CalculatorOverrides | null
  note: string | null
}

export interface CalculatorRow {
  employeeId: string
  fullName: string
  position: string
  department: string
  workLocation: string
  groupId?: string
  groupName?: string
  hireDate: string
  /** Category from the position (before any override). */
  positionCategory?: string
  coefficientDepartment: string
  tenureYears: number
  /** True when HR typed the staj instead of using the hire date. */
  tenureOverridden: boolean
  headcount: number
  /** True when the category counts subordinates but the person has none. */
  leaderWithoutTeam: boolean
  hasManager: boolean
  licence: string | null
  distinction: string | null
  overrides: CalculatorOverrides | null
  note: string | null
  realSalary: number | null
  result: CalculationResult
  /** Recommended minus real salary; undefined when either is missing. */
  difference?: number
}

const round2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100

export function buildCalculatorRows(
  employees: EmployeeProfile[],
  config: SalaryCalculatorConfig,
  inputs: CalculatorEmployeeInput[],
  asOf: Date,
  groupNames: Record<string, string> = {}
): CalculatorRow[] {
  const headcounts = countSubordinates(
    employees.map((e) => ({ id: e.id, managerId: e.employment.managerId, active: e.employmentStatus === "active" }))
  )
  const inputById = new Map(inputs.map((i) => [i.employeeId, i]))

  return employees
    .filter((e) => e.employmentStatus === "active")
    .map((e) => {
      const employment = e.employment
      const input = inputById.get(e.id)
      const start = config.tenureFrom === "actualStart" ? companyStart(employment)?.date : employment.hireDate
      const overrides = input?.overrides ?? null
      const tenureOverridden = typeof overrides?.tenureYears === "number"
      const tenureYears = tenureOverridden ? overrides!.tenureYears! : wholeYearsOfService(start, asOf)
      const headcount = headcounts.get(e.id) ?? 0
      const positionCategory = categoryForPosition(config, employment.position)
      const coefficientDepartment = coefficientDepartmentFor(config, employment)
      const realSalary = typeof e.payroll?.baseSalary === "number" && e.payroll.baseSalary > 0 ? e.payroll.baseSalary : null

      const result = calculateRecommendation(
        {
          category: positionCategory,
          coefficientDepartment,
          tenureYears,
          headcount,
          licence: input?.licence ?? undefined,
          distinction: input?.distinction ?? undefined,
          realSalary: realSalary ?? undefined,
          overrides: overrides ?? undefined,
        },
        config
      )
      const rule = findCategory(config, result.category)
      return {
        employeeId: e.id,
        fullName: getFullLegalName(e.personal),
        position: employment.position ?? "",
        department: employment.department ?? "",
        workLocation: employment.workLocation || employment.branch || "",
        groupId: employment.groupId,
        groupName: employment.groupId ? groupNames[employment.groupId] : undefined,
        hireDate: employment.hireDate,
        positionCategory,
        coefficientDepartment: overrides?.coefficientDepartment ?? coefficientDepartment,
        tenureYears,
        tenureOverridden,
        headcount,
        leaderWithoutTeam: !!rule?.headcount.enabled && headcount === 0,
        hasManager: !!employment.managerId,
        licence: input?.licence ?? null,
        distinction: input?.distinction ?? null,
        overrides,
        note: input?.note ?? null,
        realSalary,
        result,
        difference: result.recommended !== undefined && realSalary !== null ? round2(result.recommended - realSalary) : undefined,
      }
    })
}

export interface CalculatorTotals {
  count: number
  withRecommendation: number
  real: number
  recommended: number
  /** Over the rows that have both figures. */
  difference: number
  withoutCategory: number
  leadersWithoutTeam: number
  withoutManager: number
  overridden: number
}

export function summarizeCalculatorRows(rows: CalculatorRow[]): CalculatorTotals {
  const totals: CalculatorTotals = {
    count: rows.length,
    withRecommendation: 0,
    real: 0,
    recommended: 0,
    difference: 0,
    withoutCategory: 0,
    leadersWithoutTeam: 0,
    withoutManager: 0,
    overridden: 0,
  }
  for (const r of rows) {
    if (r.result.recommended !== undefined) {
      totals.withRecommendation += 1
      totals.recommended += r.result.recommended
    }
    if (r.realSalary !== null) totals.real += r.realSalary
    if (r.difference !== undefined) totals.difference += r.difference
    if (r.result.warnings.includes("noCategory") || r.result.warnings.includes("unknownCategory")) totals.withoutCategory += 1
    if (r.leaderWithoutTeam) totals.leadersWithoutTeam += 1
    if (!r.hasManager) totals.withoutManager += 1
    if (r.result.overridden) totals.overridden += 1
  }
  totals.real = round2(totals.real)
  totals.recommended = round2(totals.recommended)
  totals.difference = round2(totals.difference)
  return totals
}
