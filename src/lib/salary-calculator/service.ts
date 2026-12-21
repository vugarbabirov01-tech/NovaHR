/**
 * Loads everything the calculator needs and builds the rows. Reads only.
 */
import { findAllEmployeeGroups } from "@/repositories/employee-group-repository"
import { findAllEmployees } from "@/repositories/employee-repository"
import { findCalculatorEmployeeInputs, findCalculatorSettings } from "@/repositories/salary-calculator-repository"

import type { SalaryCalculatorConfig } from "./config"
import { buildCalculatorRows, type CalculatorRow } from "./rows"
import { withDefaults } from "./validation"

export async function loadCalculator(asOf: Date = new Date()): Promise<{
  config: SalaryCalculatorConfig
  isDefault: boolean
  rows: CalculatorRow[]
  groups: { id: string; name: string }[]
}> {
  const [stored, employees, inputs, groups] = await Promise.all([
    findCalculatorSettings(),
    findAllEmployees(),
    findCalculatorEmployeeInputs(),
    findAllEmployeeGroups(),
  ])
  const config = withDefaults(stored?.config)
  const groupNames = Object.fromEntries(groups.map((g) => [g.id, g.name]))
  const rows = buildCalculatorRows(employees, config, inputs, asOf, groupNames)
  rows.sort((a, b) => a.fullName.localeCompare(b.fullName, "az"))
  return { config, isDefault: !stored, rows, groups: groups.map((g) => ({ id: g.id, name: g.name })) }
}
