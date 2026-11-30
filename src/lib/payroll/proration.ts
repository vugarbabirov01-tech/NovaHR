/**
 * Pay for a month the employee joined part-way through:
 *   monthly salary × working days from the hire date / working days in the month.
 *
 * Payroll counts a six-day week (Monday–Saturday) for everyone, minus the
 * company-wide non-working days in the holiday calendar.
 */
const SUNDAY = 0

export interface Proration {
  /** Working days in the whole month. */
  workingDays: number
  /** Working days the employee is paid for. */
  paidDays: number
  amount: number
}

export const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100

/** `fromDate` ("YYYY-MM-DD") limits the count to that day and later. */
export function countPayrollWorkingDays(
  year: number,
  month: number,
  holidays: ReadonlySet<string>,
  fromDate?: string
): number {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  let count = 0
  for (let day = 1; day <= lastDay; day++) {
    const date = new Date(Date.UTC(year, month - 1, day))
    const iso = date.toISOString().slice(0, 10)
    if (date.getUTCDay() === SUNDAY || holidays.has(iso)) continue
    if (fromDate && iso < fromDate) continue
    count += 1
  }
  return count
}

/** Whether someone hired on this date belongs in the month's payroll at all. */
export function isHiredByEndOfMonth(hireDate: string | undefined, year: number, month: number): boolean {
  if (!hireDate) return true
  return hireDate.slice(0, 7) <= `${year}-${String(month).padStart(2, "0")}`
}

export function prorateSalary(
  monthlySalary: number,
  hireDate: string | undefined,
  year: number,
  month: number,
  holidays: ReadonlySet<string>
): Proration {
  const workingDays = countPayrollWorkingDays(year, month, holidays)
  const paidDays = countPayrollWorkingDays(year, month, holidays, hireDate || undefined)
  const amount =
    paidDays === workingDays || workingDays === 0 ? monthlySalary : roundMoney((monthlySalary * paidDays) / workingDays)
  return { workingDays, paidDays, amount }
}
