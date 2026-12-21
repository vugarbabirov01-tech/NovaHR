/**
 * Storage for the salary calculator: its settings, per-employee inputs and
 * the change log. Nothing here touches an employee's salary or any payroll
 * table — the calculator only recommends.
 */
import { Prisma, type PrismaClient } from "@/generated/prisma/client"
import { prisma, type PrismaClientOrTransaction } from "@/lib/prisma"
import type { CalculatorOverrides } from "@/lib/salary-calculator/calculate"
import type { SalaryCalculatorConfig } from "@/lib/salary-calculator/config"

const SETTINGS_ID = "default"

export interface CalculatorActor {
  userId: string
  userName: string
}

export interface StoredEmployeeInput {
  employeeId: string
  licence: string | null
  distinction: string | null
  overrides: CalculatorOverrides | null
  note: string | null
  updatedAt: Date
}

export interface CalculatorAuditEntry {
  id: string
  kind: "settings" | "employee"
  employeeId: string | null
  before: unknown
  after: unknown
  note: string | null
  userName: string | null
  createdAt: Date
}

const json = (value: unknown) =>
  value === null || value === undefined ? Prisma.NullableJsonNullValueInput.JsonNull : (value as object)

/** The stored settings, or null when only the defaults have ever been used. */
export async function findCalculatorSettings(
  client: PrismaClientOrTransaction = prisma
): Promise<{ config: SalaryCalculatorConfig; updatedAt: Date; updatedBy: string | null } | null> {
  const row = await client.salaryCalculatorSettings.findUnique({ where: { id: SETTINGS_ID } })
  return row ? { config: row.config as unknown as SalaryCalculatorConfig, updatedAt: row.updatedAt, updatedBy: row.updatedBy } : null
}

/** Saves the settings and logs the change, in one transaction. */
export async function saveCalculatorSettings(
  config: SalaryCalculatorConfig,
  before: SalaryCalculatorConfig,
  actor: CalculatorActor,
  note?: string,
  client: PrismaClient = prisma
): Promise<void> {
  await client.$transaction(async (tx) => {
    await tx.salaryCalculatorSettings.upsert({
      where: { id: SETTINGS_ID },
      create: { id: SETTINGS_ID, config: config as unknown as object, updatedBy: actor.userName },
      update: { config: config as unknown as object, updatedBy: actor.userName },
    })
    await tx.salaryCalculatorAuditEntry.create({
      data: { kind: "settings", before: json(before), after: json(config), note: note ?? null, userId: actor.userId, userName: actor.userName },
    })
  })
}

function toInput(row: {
  employeeId: string
  licence: string | null
  distinction: string | null
  overrides: unknown
  note: string | null
  updatedAt: Date
}): StoredEmployeeInput {
  return { ...row, overrides: (row.overrides as CalculatorOverrides | null) ?? null }
}

export async function findCalculatorEmployeeInputs(client: PrismaClientOrTransaction = prisma): Promise<StoredEmployeeInput[]> {
  const rows = await client.salaryCalculatorEmployeeInput.findMany()
  return rows.map(toInput)
}

export async function findCalculatorEmployeeInput(
  employeeId: string,
  client: PrismaClientOrTransaction = prisma
): Promise<StoredEmployeeInput | null> {
  const row = await client.salaryCalculatorEmployeeInput.findUnique({ where: { employeeId } })
  return row ? toInput(row) : null
}

export interface EmployeeInputChange {
  licence: string | null
  distinction: string | null
  overrides: CalculatorOverrides | null
  note: string | null
}

/** Saves one employee's calculator inputs (an all-empty change removes the row) and logs it. */
export async function saveCalculatorEmployeeInput(
  employeeId: string,
  change: EmployeeInputChange,
  actor: CalculatorActor,
  client: PrismaClient = prisma
): Promise<void> {
  await client.$transaction(async (tx) => {
    const before = await tx.salaryCalculatorEmployeeInput.findUnique({ where: { employeeId } })
    const empty = !change.licence && !change.distinction && !change.overrides && !change.note
    if (empty) {
      if (before) await tx.salaryCalculatorEmployeeInput.delete({ where: { employeeId } })
    } else {
      const data = { ...change, overrides: json(change.overrides), updatedBy: actor.userName }
      await tx.salaryCalculatorEmployeeInput.upsert({ where: { employeeId }, create: { employeeId, ...data }, update: data })
    }
    await tx.salaryCalculatorAuditEntry.create({
      data: {
        kind: "employee",
        employeeId,
        before: json(before ? { licence: before.licence, distinction: before.distinction, overrides: before.overrides, note: before.note } : null),
        after: json(empty ? null : change),
        userId: actor.userId,
        userName: actor.userName,
      },
    })
  })
}

export async function findCalculatorAudit(
  options: { kind?: "settings" | "employee"; employeeId?: string; take?: number } = {},
  client: PrismaClientOrTransaction = prisma
): Promise<CalculatorAuditEntry[]> {
  const rows = await client.salaryCalculatorAuditEntry.findMany({
    where: { kind: options.kind, employeeId: options.employeeId },
    orderBy: { createdAt: "desc" },
    take: options.take ?? 50,
  })
  return rows.map((r) => ({ ...r, kind: r.kind as CalculatorAuditEntry["kind"] }))
}
