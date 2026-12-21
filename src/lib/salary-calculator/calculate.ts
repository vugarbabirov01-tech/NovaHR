/**
 * The salary recommendation, as the Excel calculator works it out:
 *
 *   recommended = base + (base·staj − base) + (base·headcount − base) + (base·distinction − base)
 *
 * The coefficient increases are added to each other, not multiplied.
 * A pure function: it reads settings and inputs and writes nothing.
 */
import type { CategoryRule, CoefficientBand, SalaryCalculatorConfig } from "./config"
import { positionKey } from "./config"

export interface CalculatorOverrides {
  /** Whole years of staj typed by HR, used instead of the Nova hire date. */
  tenureYears?: number
  category?: string
  coefficientDepartment?: string
  base?: number
  stajCoefficient?: number
  headcountCoefficient?: number
  distinctionCoefficient?: number
  /** A fixed recommendation that replaces the calculation. */
  recommended?: number
}

export interface CalculationInput {
  category: string | undefined
  coefficientDepartment: string
  /** Whole years of service. */
  tenureYears: number
  /** Active subordinates at every level below the employee. */
  headcount: number
  licence?: string
  distinction?: string
  realSalary?: number
  overrides?: CalculatorOverrides
}

export type CalculationWarning =
  | "noCategory"
  | "unknownCategory"
  | "noBase"
  | "unknownLicence"
  | "unknownDistinction"
  | "unknownDepartment"
  | "aboveMaximum"

export interface CalculationResult {
  category?: string
  base?: number
  stajCoefficient: number
  headcountCoefficient: number
  distinctionCoefficient: number
  /** Undefined when the inputs are not enough for a recommendation. */
  recommended?: number
  /** True when the recommendation was limited to the category maximum. */
  capped: boolean
  /** True when any override was used. */
  overridden: boolean
  warnings: CalculationWarning[]
}

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100

/** The first band the value falls in, as Excel's MATCH does; 1 when none or the column is missing. */
export function bandCoefficient(bands: CoefficientBand[], value: number, department: string): number {
  const band = bands.find((b) => value >= b.min && value <= b.max)
  const coefficient = band?.values[department]
  return typeof coefficient === "number" ? coefficient : 1
}

export function findCategory(config: SalaryCalculatorConfig, name: string | undefined): CategoryRule | undefined {
  return name ? config.categories.find((c) => c.name === name) : undefined
}

export function calculateRecommendation(input: CalculationInput, config: SalaryCalculatorConfig): CalculationResult {
  const o = input.overrides ?? {}
  const warnings: CalculationWarning[] = []
  const categoryName = o.category ?? input.category
  const department = o.coefficientDepartment ?? input.coefficientDepartment
  const overridden = Object.values(o).some((v) => v !== undefined)
  const rule = findCategory(config, categoryName)
  if (!config.departments.includes(department)) warnings.push("unknownDepartment")

  const result = (partial: Partial<CalculationResult>): CalculationResult => ({
    category: categoryName,
    stajCoefficient: 1,
    headcountCoefficient: 1,
    distinctionCoefficient: 1,
    capped: false,
    overridden,
    warnings,
    ...partial,
  })

  if (o.recommended !== undefined) return result({ base: o.base, recommended: round2(o.recommended) })
  if (!categoryName) warnings.push("noCategory")
  else if (!rule) warnings.push("unknownCategory")

  // Base: a licence first, then the category.
  let base = o.base
  if (base === undefined) {
    const licence = input.licence?.trim().toUpperCase()
    if (licence) {
      if (licence in config.licenceBases) base = config.licenceBases[licence]
      else warnings.push("unknownLicence")
    }
  }
  if (base === undefined && rule) {
    if (rule.baseFromRealSalary) base = input.realSalary
    else if (rule.newEmployeeBase && input.tenureYears === 0) base = config.newEmployeeBase
    else base = rule.base ?? undefined
  }
  if (base === undefined) {
    if (rule) warnings.push("noBase")
    return result({})
  }

  let distinctionCoefficient = o.distinctionCoefficient ?? 1
  const mark = input.distinction?.trim().toUpperCase()
  if (mark && o.distinctionCoefficient === undefined) {
    if (mark in config.distinctions) distinctionCoefficient = config.distinctions[mark]
    else {
      warnings.push("unknownDistinction")
      return result({ base })
    }
  }

  const stajCoefficient =
    o.stajCoefficient ?? (rule?.staj.enabled ? bandCoefficient(rule.staj.bands, input.tenureYears, department) : 1)
  const headcountApplies =
    rule?.headcount.enabled && input.tenureYears >= (rule.headcount.minTenureYears ?? 0) && input.headcount > 0
  const headcountCoefficient =
    o.headcountCoefficient ??
    (headcountApplies ? bandCoefficient(rule!.headcount.bands, input.headcount, department) : 1)

  let recommended =
    base + (base * stajCoefficient - base) + (base * headcountCoefficient - base) + (base * distinctionCoefficient - base)
  let capped = false
  if (rule?.max != null && recommended > rule.max) {
    if (config.capAtMaximum) {
      recommended = rule.max
      capped = true
    } else warnings.push("aboveMaximum")
  }

  return result({ base, stajCoefficient, headcountCoefficient, distinctionCoefficient, recommended: round2(recommended), capped })
}

/** Category of a Nova position, from the settings. */
export function categoryForPosition(config: SalaryCalculatorConfig, position: string | undefined): string | undefined {
  return config.positionCategories[positionKey(position)]
}

/** Coefficient department of an employee: the first matching rule, else the default. */
export function coefficientDepartmentFor(
  config: SalaryCalculatorConfig,
  employment: { position?: string; department?: string }
): string {
  const position = positionKey(employment.position)
  for (const rule of config.departmentRules) {
    if (rule.positionContains && !position.includes(positionKey(rule.positionContains))) continue
    if (rule.novaDepartment && rule.novaDepartment !== employment.department) continue
    if (!rule.positionContains && !rule.novaDepartment) continue
    return rule.coefficientDepartment
  }
  return config.defaultDepartment
}

/** Whole years from `start` ("YYYY-MM-DD", or "YYYY" from 1 January) to `asOf`; 0 when unknown or in the future. */
export function wholeYearsOfService(start: string | undefined, asOf: Date): number {
  if (!start) return 0
  const iso = /^\d{4}$/.test(start) ? `${start}-01-01` : start
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!match) return 0
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])]
  let years = asOf.getUTCFullYear() - y
  const month = asOf.getUTCMonth() + 1
  if (month < m || (month === m && asOf.getUTCDate() < d)) years -= 1
  return Math.max(0, years)
}

/**
 * Active subordinates at every level below each manager. Former employees are
 * not counted and do not pass the count on; a reporting loop is cut, not followed.
 */
export function countSubordinates(
  employees: { id: string; managerId?: string | null; active: boolean }[]
): Map<string, number> {
  const children = new Map<string, string[]>()
  const active = new Map(employees.map((e) => [e.id, e.active]))
  for (const e of employees) {
    if (!e.managerId || e.managerId === e.id) continue
    const list = children.get(e.managerId) ?? []
    list.push(e.id)
    children.set(e.managerId, list)
  }
  const counts = new Map<string, number>()
  for (const e of employees) {
    const seen = new Set<string>([e.id])
    const stack = [...(children.get(e.id) ?? [])]
    let count = 0
    while (stack.length) {
      const id = stack.pop()!
      if (seen.has(id) || !active.get(id)) continue
      seen.add(id)
      count += 1
      stack.push(...(children.get(id) ?? []))
    }
    counts.set(e.id, count)
  }
  return counts
}
