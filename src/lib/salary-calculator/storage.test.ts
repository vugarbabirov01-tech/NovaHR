import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { createAuthTestSandbox, type AuthSandbox } from "@/lib/auth/test-sandbox-db"
import { DEFAULT_SALARY_CALCULATOR_CONFIG as defaults } from "@/lib/salary-calculator/config"
import {
  findCalculatorAudit,
  findCalculatorEmployeeInput,
  findCalculatorSettings,
  saveCalculatorEmployeeInput,
  saveCalculatorSettings,
} from "@/repositories/salary-calculator-repository"

// A fresh, empty database with every migration — never the real dev.db.
let sandbox: AuthSandbox
const actor = { userId: "u-test", userName: "Test User" }
const employeeData = { personal: { firstName: "Test", lastName: "Worker" }, payroll: { baseSalary: 700, grossSalary: 700 } }

beforeAll(async () => {
  sandbox = createAuthTestSandbox()
  await sandbox.client.employee.create({ data: { id: "EMP-T1", finCode: "TEST001", data: employeeData } })
}, 120_000)

afterAll(async () => sandbox?.cleanup())

async function salaryState() {
  const c = sandbox.client
  return {
    employees: await c.employee.findMany({ select: { id: true, data: true } }),
    periods: await c.payrollPeriod.count(),
    records: await c.payrollEmployeeRecord.count(),
    adjustments: await c.payrollAdjustment.count(),
  }
}

describe("salary calculator storage", () => {
  it("saves settings with a history entry and changes no salary", async () => {
    const before = await salaryState()
    const changed = {
      ...defaults,
      categories: defaults.categories.map((c) => (c.name === "Gözətçi" ? { ...c, base: 700 } : c)),
    }
    await saveCalculatorSettings(changed, defaults, actor, "test", sandbox.client)

    const stored = await findCalculatorSettings(sandbox.client)
    expect(stored?.config.categories.find((c) => c.name === "Gözətçi")?.base).toBe(700)
    expect(stored?.updatedBy).toBe("Test User")
    const audit = await findCalculatorAudit({ kind: "settings" }, sandbox.client)
    expect(audit).toHaveLength(1)
    expect(audit[0]).toMatchObject({ note: "test", userName: "Test User" })
    expect(await salaryState()).toEqual(before)
  })

  it("saves and clears an employee's inputs and changes no salary", async () => {
    const before = await salaryState()
    await saveCalculatorEmployeeInput(
      "EMP-T1",
      { licence: "C", distinction: "F9", overrides: { stajCoefficient: 1 }, note: "individual" },
      actor,
      sandbox.client
    )
    expect(await findCalculatorEmployeeInput("EMP-T1", sandbox.client)).toMatchObject({
      licence: "C",
      distinction: "F9",
      overrides: { stajCoefficient: 1 },
    })

    await saveCalculatorEmployeeInput("EMP-T1", { licence: null, distinction: null, overrides: null, note: null }, actor, sandbox.client)
    expect(await findCalculatorEmployeeInput("EMP-T1", sandbox.client)).toBeNull()
    expect(await findCalculatorAudit({ employeeId: "EMP-T1" }, sandbox.client)).toHaveLength(2)
    expect(await salaryState()).toEqual(before)
  })
})
