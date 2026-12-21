/**
 * What changed between two versions of the calculator settings, for the
 * history list. Tables are reported as "changed", not cell by cell.
 */
import type { CategoryRule, SalaryCalculatorConfig } from "./config"

export type ConfigChangeField =
  | "base"
  | "max"
  | "newEmployeeBase"
  | "baseFromRealSalary"
  | "stajEnabled"
  | "stajTable"
  | "headcountEnabled"
  | "headcountMinTenure"
  | "headcountTable"
  | "categoryAdded"
  | "categoryRemoved"
  | "newEmployeeBaseAmount"
  | "capAtMaximum"
  | "tenureFrom"
  | "defaultDepartment"
  | "departmentRules"
  | "licenceBases"
  | "distinctions"
  | "departments"
  | "positionCategory"

export interface ConfigChange {
  /** Category or position name; empty for general settings. */
  subject: string
  field: ConfigChangeField
  from?: string
  to?: string
}

const text = (v: unknown) => (v === null || v === undefined || v === "" ? "—" : String(v))
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

export function describeConfigChanges(before: SalaryCalculatorConfig, after: SalaryCalculatorConfig): ConfigChange[] {
  const changes: ConfigChange[] = []
  const general = (field: ConfigChangeField, a: unknown, b: unknown, values = true) => {
    if (!same(a, b)) changes.push(values ? { subject: "", field, from: text(a), to: text(b) } : { subject: "", field })
  }
  general("newEmployeeBaseAmount", before.newEmployeeBase, after.newEmployeeBase)
  general("capAtMaximum", before.capAtMaximum, after.capAtMaximum)
  general("tenureFrom", before.tenureFrom, after.tenureFrom)
  general("defaultDepartment", before.defaultDepartment, after.defaultDepartment)
  general("departments", before.departments, after.departments, false)
  general("departmentRules", before.departmentRules, after.departmentRules, false)
  general("licenceBases", before.licenceBases, after.licenceBases, false)
  general("distinctions", before.distinctions, after.distinctions, false)

  const oldCategories = new Map(before.categories.map((c) => [c.name, c]))
  const newCategories = new Map(after.categories.map((c) => [c.name, c]))
  for (const [name] of oldCategories) if (!newCategories.has(name)) changes.push({ subject: name, field: "categoryRemoved" })
  for (const [name, b] of newCategories) {
    const a = oldCategories.get(name)
    if (!a) {
      changes.push({ subject: name, field: "categoryAdded" })
      continue
    }
    const field = (f: ConfigChangeField, pick: (c: CategoryRule) => unknown, values = true) => {
      if (!same(pick(a), pick(b))) changes.push(values ? { subject: name, field: f, from: text(pick(a)), to: text(pick(b)) } : { subject: name, field: f })
    }
    field("base", (c) => c.base)
    field("max", (c) => c.max)
    field("newEmployeeBase", (c) => c.newEmployeeBase ?? false)
    field("baseFromRealSalary", (c) => c.baseFromRealSalary ?? false)
    field("stajEnabled", (c) => c.staj.enabled)
    field("stajTable", (c) => c.staj.bands, false)
    field("headcountEnabled", (c) => c.headcount.enabled)
    field("headcountMinTenure", (c) => c.headcount.minTenureYears)
    field("headcountTable", (c) => c.headcount.bands, false)
  }

  const positions = new Set([...Object.keys(before.positionCategories), ...Object.keys(after.positionCategories)])
  for (const p of [...positions].sort()) {
    const a = before.positionCategories[p]
    const b = after.positionCategories[p]
    if (a !== b) changes.push({ subject: p, field: "positionCategory", from: text(a), to: text(b) })
  }
  return changes
}
