import { describe, expect, it } from "vitest"

import { countPayrollWorkingDays, isHiredByEndOfMonth, prorateSalary } from "@/lib/payroll/proration"

// November 2026: Sundays 1, 8, 15, 22, 29; non-working 9 and 10 (and the 8th, a Sunday).
const holidays = new Set(["2026-11-08", "2026-11-09", "2026-11-10"])

describe("payroll working days", () => {
  it("counts Monday to Saturday without holidays", () => {
    expect(countPayrollWorkingDays(2026, 11, holidays)).toBe(23)
    expect(countPayrollWorkingDays(2026, 11, new Set())).toBe(25)
    expect(countPayrollWorkingDays(2026, 11, holidays, "2026-11-16")).toBe(13)
  })
})

describe("prorateSalary", () => {
  it("pays the share of working days from the hire date", () => {
    expect(prorateSalary(700, "2026-11-16", 2026, 11, holidays)).toEqual({ workingDays: 23, paidDays: 13, amount: 395.65 })
  })

  it("pays in full from the first working day or an earlier month", () => {
    for (const hired of ["2026-11-01", "2026-11-02", "2019-05-01", undefined, ""]) {
      expect(prorateSalary(700, hired, 2026, 11, holidays).amount).toBe(700)
    }
    expect(prorateSalary(700, "2026-11-03", 2026, 11, holidays)).toEqual({ workingDays: 23, paidDays: 22, amount: 669.57 })
  })

  it("pays nothing when only non-working days remain", () => {
    expect(prorateSalary(700, "2026-11-29", 2026, 11, holidays).paidDays).toBe(1)
    expect(prorateSalary(700, "2026-05-31", 2026, 5, new Set()).amount).toBe(0)
  })
})

describe("isHiredByEndOfMonth", () => {
  it("keeps people out of months before they joined", () => {
    expect(isHiredByEndOfMonth("2026-11-30", 2026, 11)).toBe(true)
    expect(isHiredByEndOfMonth("2026-11-01", 2026, 10)).toBe(false)
    expect(isHiredByEndOfMonth("2025-12-31", 2026, 1)).toBe(true)
    expect(isHiredByEndOfMonth(undefined, 2026, 1)).toBe(true)
  })
})
