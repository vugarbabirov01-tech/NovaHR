/**
 * Checks calculator settings before they are saved, so a typo cannot leave
 * the calculator with a table it cannot read.
 */
import { z } from "zod"

import { DEFAULT_SALARY_CALCULATOR_CONFIG, type SalaryCalculatorConfig } from "./config"

const amount = z.number().finite().min(0).max(1_000_000)
const coefficient = z.number().finite().min(0).max(10)

const band = z.object({
  min: z.number().int().min(0),
  max: z.number().int().min(0),
  values: z.record(z.string(), coefficient),
})

const category = z.object({
  name: z.string().trim().min(1).max(80),
  base: amount.nullable(),
  max: amount.nullable(),
  baseFromRealSalary: z.boolean().optional(),
  newEmployeeBase: z.boolean().optional(),
  staj: z.object({ enabled: z.boolean(), bands: z.array(band).max(50) }),
  headcount: z.object({ enabled: z.boolean(), minTenureYears: z.number().int().min(0).max(80).optional(), bands: z.array(band).max(50) }),
})

const schema = z.object({
  departments: z.array(z.string().trim().min(1).max(80)).min(1).max(50),
  defaultDepartment: z.string(),
  departmentRules: z
    .array(
      z.object({
        positionContains: z.string().trim().max(80).optional(),
        novaDepartment: z.string().trim().max(120).optional(),
        coefficientDepartment: z.string(),
      })
    )
    .max(200),
  categories: z.array(category).min(1).max(100),
  newEmployeeBase: amount,
  licenceBases: z.record(z.string().trim().min(1).max(10), amount),
  distinctions: z.record(z.string().trim().min(1).max(10), coefficient),
  capAtMaximum: z.boolean(),
  tenureFrom: z.enum(["hireDate", "actualStart"]),
  positionCategories: z.record(z.string(), z.string()),
})

export type ConfigValidation = { ok: true; config: SalaryCalculatorConfig } | { ok: false; errors: string[] }

export function validateCalculatorConfig(input: unknown): ConfigValidation {
  const parsed = schema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }
  }
  const config = parsed.data as SalaryCalculatorConfig
  const errors: string[] = []
  const departments = new Set(config.departments)
  if (departments.size !== config.departments.length) errors.push("departments: duplicate name")
  if (!departments.has(config.defaultDepartment)) errors.push("defaultDepartment: not in departments")
  for (const rule of config.departmentRules) {
    if (!departments.has(rule.coefficientDepartment)) errors.push(`departmentRules: unknown department "${rule.coefficientDepartment}"`)
    if (!rule.positionContains && !rule.novaDepartment) errors.push("departmentRules: a rule needs a position or a department")
  }
  const names = new Set<string>()
  for (const c of config.categories) {
    if (names.has(c.name)) errors.push(`categories: duplicate "${c.name}"`)
    names.add(c.name)
    for (const [kind, table] of [["staj", c.staj.bands], ["headcount", c.headcount.bands]] as const) {
      for (const b of table) {
        if (b.min > b.max) errors.push(`${c.name} ${kind}: ${b.min}–${b.max} is backwards`)
        for (const d of Object.keys(b.values)) if (!departments.has(d)) errors.push(`${c.name} ${kind}: unknown department "${d}"`)
      }
    }
  }
  for (const [position, name] of Object.entries(config.positionCategories)) {
    if (!names.has(name)) errors.push(`positionCategories: "${position}" → unknown category "${name}"`)
  }
  return errors.length ? { ok: false, errors } : { ok: true, config }
}

/** Stored settings over the defaults, so a setting added later still has a value. */
export function withDefaults(stored: Partial<SalaryCalculatorConfig> | null | undefined): SalaryCalculatorConfig {
  return { ...DEFAULT_SALARY_CALCULATOR_CONFIG, ...(stored ?? {}) }
}

const optionalNumber = (max: number) => z.number().finite().min(0).max(max).optional()

const inputSchema = z.object({
  licence: z.string().trim().max(10).nullable(),
  distinction: z.string().trim().max(10).nullable(),
  note: z.string().trim().max(500).nullable(),
  overrides: z
    .object({
      category: z.string().optional(),
      coefficientDepartment: z.string().optional(),
      tenureYears: z.number().int().min(0).max(70).optional(),
      base: optionalNumber(1_000_000),
      stajCoefficient: optionalNumber(10),
      headcountCoefficient: optionalNumber(10),
      distinctionCoefficient: optionalNumber(10),
      recommended: optionalNumber(1_000_000),
    })
    .nullable(),
})

export type EmployeeInputValidation =
  | { ok: true; change: z.infer<typeof inputSchema> }
  | { ok: false; errors: string[] }

/** One employee's calculator inputs: codes and names must exist in the settings. */
export function validateEmployeeInput(input: unknown, config: SalaryCalculatorConfig): EmployeeInputValidation {
  const parsed = inputSchema.safeParse(input)
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }
  const change = parsed.data
  const errors: string[] = []
  const blank = (v: string | null) => (v && v.length ? v : null)
  change.licence = blank(change.licence?.toUpperCase() ?? null)
  change.distinction = blank(change.distinction?.toUpperCase() ?? null)
  change.note = blank(change.note)
  if (change.licence && !(change.licence in config.licenceBases)) errors.push(`licence: unknown "${change.licence}"`)
  if (change.distinction && !(change.distinction in config.distinctions)) errors.push(`distinction: unknown "${change.distinction}"`)
  const o = change.overrides
  if (o) {
    for (const key of Object.keys(o) as (keyof typeof o)[]) if (o[key] === undefined || o[key] === "") delete o[key]
    if (o.category && !config.categories.some((c) => c.name === o.category)) errors.push(`category: unknown "${o.category}"`)
    if (o.coefficientDepartment && !config.departments.includes(o.coefficientDepartment)) {
      errors.push(`coefficientDepartment: unknown "${o.coefficientDepartment}"`)
    }
    if (Object.keys(o).length === 0) change.overrides = null
  }
  return errors.length ? { ok: false, errors } : { ok: true, change }
}
