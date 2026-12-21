import { prisma, type PrismaClientOrTransaction } from "@/lib/prisma"
import type { PayrollPeriodModel, PayrollEmployeeRecordModel } from "@/generated/prisma/models"

export type { PayrollPeriodModel as PayrollPeriod, PayrollEmployeeRecordModel as PayrollEmployeeRecord }

export function findPayrollPeriod(
  tenantId: string,
  year: number,
  month: number,
  client: PrismaClientOrTransaction = prisma
): Promise<PayrollPeriodModel | null> {
  return client.payrollPeriod.findUnique({ where: { tenantId_year_month: { tenantId, year, month } } })
}

export interface CreatePayrollPeriodInput {
  tenantId: string
  year: number
  month: number
  startDate: Date
  endDate: Date
}

export function createPayrollPeriod(
  input: CreatePayrollPeriodInput,
  client: PrismaClientOrTransaction = prisma
): Promise<PayrollPeriodModel> {
  return client.payrollPeriod.create({ data: input })
}

export function findPayrollEmployeeRecords(
  payrollPeriodId: string,
  client: PrismaClientOrTransaction = prisma
): Promise<PayrollEmployeeRecordModel[]> {
  return client.payrollEmployeeRecord.findMany({ where: { payrollPeriodId } })
}

export function findPayrollPeriodById(
  id: string,
  client: PrismaClientOrTransaction = prisma
): Promise<PayrollPeriodModel | null> {
  return client.payrollPeriod.findUnique({ where: { id } })
}

export function findPayrollRecordById(
  id: string,
  client: PrismaClientOrTransaction = prisma
): Promise<PayrollEmployeeRecordModel | null> {
  return client.payrollEmployeeRecord.findUnique({ where: { id } })
}

/** SQLite takes at most 999 bound parameters per query, and a period can
 * hold more records than that, so the ids are sent in chunks. */
const MAX_IDS_PER_QUERY = 900

export async function findAdjustmentsByRecordIds(
  recordIds: string[],
  client: PrismaClientOrTransaction = prisma
) {
  const chunks: string[][] = []
  for (let i = 0; i < recordIds.length; i += MAX_IDS_PER_QUERY) chunks.push(recordIds.slice(i, i + MAX_IDS_PER_QUERY))
  // One chunk at a time: the client may be an interactive transaction.
  const results = []
  for (const ids of chunks) results.push(...(await client.payrollAdjustment.findMany({ where: { recordId: { in: ids } } })))
  return results.sort((x, y) => x.createdAt.getTime() - y.createdAt.getTime())
}

export function findPayrollPeriodEvents(payrollPeriodId: string, client: PrismaClientOrTransaction = prisma) {
  return client.payrollPeriodEvent.findMany({ where: { payrollPeriodId }, orderBy: { createdAt: "desc" } })
}

/** Report Builder's PAYROLL data source only — across every period, with
 * the parent period included for year/month/status. Deliberately not used
 * by anything that reads baseSalary/additions/deductions/gross/net (the
 * report's own flattening function never reads those fields either — see
 * payroll-report-data-source.ts and payroll-field-registry.ts). */
export function findAllPayrollEmployeeRecordsWithPeriod(client: PrismaClientOrTransaction = prisma) {
  return client.payrollEmployeeRecord.findMany({
    include: { payrollPeriod: true },
    orderBy: { createdAt: "desc" },
  })
}

export interface CreatePayrollEmployeeRecordInput {
  payrollPeriodId: string
  employeeId: string
  baseSalary: number
  monthlySalary: number
  workingDays: number
  paidDays: number
  groupId: string | null
  currency: string
  additions: number
  deductions: number
  grossAmount: number
  netAmount: number
}

/** SQLite's createMany has no skipDuplicates (Postgres/MySQL only) — the
 * unique [payrollPeriodId, employeeId] index is still the hard backstop
 * against a genuine duplicate, it just surfaces as a thrown error here
 * instead of a silent skip. ensurePayrollPeriod already runs the
 * who's-missing check and this call inside one transaction, which is
 * enough to keep an ordinary request from racing itself. */
export function createPayrollEmployeeRecords(
  rows: CreatePayrollEmployeeRecordInput[],
  client: PrismaClientOrTransaction = prisma
): Promise<{ count: number }> {
  return client.payrollEmployeeRecord.createMany({ data: rows })
}
