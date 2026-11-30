import { describe, expect, it } from "vitest"

import { importRows } from "@/lib/employee-import/import-service"
import { validateImportRows } from "@/lib/employee-import/row-validator"
import { defaultImportSettings, type ImportableField, type ImportSettings } from "@/lib/employee-import/types"
import { wizardDataToProfile, type WizardMasterData } from "@/lib/employee-wizard-mapper"
import { defaultWizardData } from "@/types/employee-wizard"
import type { EmployeeProfile } from "@/types/employee-profile"

const masterData: WizardMasterData = {
  departments: [{ id: "d1", name: "Yaşıllıq" }],
  positions: [{ id: "p1", title: "Bağban", departmentId: "d1" }],
  companies: [{ id: "c1", name: "Şirkət" }],
  branches: [
    { id: "b1", name: "Xətai parkı", companyId: "c1" },
    { id: "b2", name: "Puşkin parkı", companyId: "c1" },
  ],
  workSchedules: [],
  managers: [{ id: "m1", name: "Rəhbər Bir" }],
  groups: [{ id: "g1", name: "Parklar" }],
}

/** A record carrying everything a file cannot express. */
function existingEmployee(): EmployeeProfile {
  const base = wizardDataToProfile(
    {
      ...defaultWizardData,
      employeeNumber: "EMP-000001",
      firstName: "Ad",
      lastName: "Soyad",
      gender: "female",
      maritalStatus: "married",
      finCode: "TEST001",
      dateOfBirth: "1990-01-01",
      phone: "+994 50 000 00 00",
      hireDate: "2020-01-01",
      employmentType: "part-time",
      contractType: "fixed-term",
      departmentId: "d1",
      positionId: "p1",
      companyId: "c1",
      branchId: "b1",
      managerId: "m1",
      groupId: "g1",
      baseSalary: 700,
    },
    masterData
  )
  return {
    ...base,
    employmentStatus: "suspended",
    employment: { ...base.employment, grade: "A", actualStartDate: "2018" },
    personal: { ...base.personal, socialInsuranceNumber: "SSN", photoUrl: "/p.png" },
    labourLaw: { ...base.labourLaw, hasDisability: true, disabilityGroup: "III" },
    payroll: { ...base.payroll, grossSalary: 805, bankName: "Bank" },
    notes: [{ id: "n", author: "HR", date: "2026-01-01", content: "qeyd" }],
    auditLog: [{ id: "a", timestamp: "2026-01-01", actor: "HR", action: "record.created" }],
  }
}

/** Validates a one-row file exactly as the wizard does, then runs the update. */
async function updateFrom(cells: Partial<Record<ImportableField, string>>, settings: Partial<ImportSettings> = {}) {
  const existing = existingEmployee()
  const all = { ...defaultImportSettings, existingEmployeeStrategy: "update" as const, ...settings }
  // The columns a row needs to pass validation.
  const row = {
    finCode: "TEST001",
    firstName: "Ad",
    lastName: "Soyad",
    gender: "Qadın",
    dateOfBirth: "1990-01-01",
    phone: "+994 50 000 00 00",
    hireDate: "2020-01-01",
    department: "Yaşıllıq",
    position: "Bağban",
    company: "Şirkət",
    ...cells,
  }
  const rows = validateImportRows(
    [{ rowNumber: 2, cells: row }],
    (Object.keys(row) as ImportableField[]).map((field) => ({ excelColumn: field, field })),
    masterData,
    new Map([["TEST001", { id: existing.id, baseSalary: 700 }]]),
    new Set([existing.employment.employeeNumber]),
    all
  )
  let saved: EmployeeProfile | undefined
  await importRows(rows, masterData, all, {
    isFinTaken: async () => true,
    getEmployeeByFin: async () => existing,
    isEmployeeNumberTaken: async () => false,
    addEmployeeProfile: async () => {},
    updateEmployeeProfile: async (_id, profile) => {
      saved = profile
    },
  })
  expect(rows[0].messages.filter((m) => m.severity === "error")).toEqual([])
  return { existing, saved: saved! }
}

describe("updating an existing employee from a file", () => {
  it("changes nothing when the file repeats what is already there", async () => {
    const { existing, saved } = await updateFrom({})
    expect(saved).toEqual(existing)
  })

  it("writes the supplied fields and keeps everything else", async () => {
    const { existing, saved } = await updateFrom({ phone: "0501112233", workLocation: "puşkin parkı" })
    expect(saved.personal).toEqual({ ...existing.personal, phone: "0501112233" })
    expect(saved.employment).toEqual({
      ...existing.employment,
      workLocation: "Puşkin parkı",
      branch: "Puşkin parkı",
      branchId: "b2",
    })
    for (const section of ["labourLaw", "payroll", "leave", "notes", "auditLog", "documents", "assets"] as const) {
      expect(saved[section]).toEqual(existing[section])
    }
    expect(saved.employmentStatus).toBe("suspended")
  })

  it("does not apply defaults for empty or unrecognised cells", async () => {
    const { saved } = await updateFrom({ employmentType: "?", contractType: "", maritalStatus: "?", manager: "Yoxdur" })
    expect(saved.employment).toMatchObject({ employmentType: "part-time", contractType: "fixed-term", managerId: "m1" })
    expect(saved.personal.maritalStatus).toBe("married")
  })

  it("changes only the salary amount, and only when asked to", async () => {
    expect((await updateFrom({ salary: "900" })).saved.payroll.baseSalary).toBe(700)
    const { saved } = await updateFrom({ salary: "900" }, { salaryStrategy: "updateFromExcel" })
    expect(saved.payroll).toMatchObject({ baseSalary: 900, grossSalary: 805, bankName: "Bank" })
  })
})
