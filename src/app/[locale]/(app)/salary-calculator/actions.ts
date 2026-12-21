"use server"

import { revalidatePath } from "next/cache"

import { requireAccess } from "@/lib/auth/access"
import { DEFAULT_SALARY_CALCULATOR_CONFIG } from "@/lib/salary-calculator/config"
import { buildCalculatorExport } from "@/lib/salary-calculator/export"
import { loadCalculator } from "@/lib/salary-calculator/service"
import { validateCalculatorConfig, validateEmployeeInput, withDefaults } from "@/lib/salary-calculator/validation"
import { findEmployeeById } from "@/repositories/employee-repository"
import { findCalculatorSettings, saveCalculatorEmployeeInput, saveCalculatorSettings } from "@/repositories/salary-calculator-repository"

export type CalculatorSettingsResult = { success: true } | { success: false; errors: string[] }

function revalidate() {
  // Best-effort: a revalidation hiccup must not report a saved change as failed.
  try {
    revalidatePath("/[locale]/salary-calculator", "layout")
  } catch {
    // The write already succeeded.
  }
}

/**
 * Saves the calculator settings. Only the calculator reads them: no salary,
 * payroll period or payslip changes.
 */
export async function saveCalculatorSettingsAction(input: unknown, note?: string): Promise<CalculatorSettingsResult> {
  const { session } = await requireAccess({ permission: "PAYROLL_EDIT", wholeOrganization: true })
  const checked = validateCalculatorConfig(input)
  if (!checked.ok) return { success: false, errors: checked.errors }
  const before = withDefaults((await findCalculatorSettings())?.config)
  await saveCalculatorSettings(checked.config, before, { userId: session.user.id, userName: session.user.fullName }, note?.trim().slice(0, 500) || undefined)
  revalidate()
  return { success: true }
}

/** Puts back the values of the Excel calculator (logged like any other change). */
export async function resetCalculatorSettingsAction(note?: string): Promise<CalculatorSettingsResult> {
  return saveCalculatorSettingsAction(DEFAULT_SALARY_CALCULATOR_CONFIG, note)
}

export type EmployeeInputResult = { success: true } | { success: false; errors: string[] }

/**
 * Saves one employee's calculator inputs (licence, distinction, individual
 * overrides). Stored apart from the employee record: no salary changes.
 */
export async function saveEmployeeCalculatorInputAction(employeeId: string, input: unknown): Promise<EmployeeInputResult> {
  const { session } = await requireAccess({ permission: "PAYROLL_EDIT", wholeOrganization: true })
  if (typeof employeeId !== "string" || !(await findEmployeeById(employeeId))) return { success: false, errors: ["employee: not found"] }
  const config = withDefaults((await findCalculatorSettings())?.config)
  const checked = validateEmployeeInput(input, config)
  if (!checked.ok) return { success: false, errors: checked.errors }
  await saveCalculatorEmployeeInput(employeeId, checked.change, { userId: session.user.id, userName: session.user.fullName })
  revalidate()
  return { success: true }
}

export type CalculatorExportResult = { success: true; data: { base64: string; fileName: string } } | { success: false }

/** The recommendation table as Excel; `employeeIds` limits it to the rows on screen. */
export async function exportCalculatorAction(locale: string, employeeIds?: string[]): Promise<CalculatorExportResult> {
  await requireAccess({ permission: "PAYROLL_VIEW_AMOUNTS", wholeOrganization: true })
  try {
    const { rows } = await loadCalculator()
    const wanted = employeeIds ? new Set(employeeIds) : null
    const data = await buildCalculatorExport(wanted ? rows.filter((r) => wanted.has(r.employeeId)) : rows, locale)
    return { success: true, data }
  } catch {
    return { success: false }
  }
}
