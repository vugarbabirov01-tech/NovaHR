import { describe, expect, it } from "vitest"

import { profileToExportRow } from "@/lib/employee-export/profile-to-export-row"
import { suggestFieldForColumn } from "@/lib/employee-import/column-mapping"
import { importRows } from "@/lib/employee-import/import-service"
import { validateImportRows } from "@/lib/employee-import/row-validator"
import { defaultImportSettings, type ImportRow } from "@/lib/employee-import/types"
import { wizardDataToProfile, type WizardMasterData } from "@/lib/employee-wizard-mapper"
import { defaultWizardData } from "@/types/employee-wizard"
import type { EmployeeProfile } from "@/types/employee-profile"

const masterData: WizardMasterData = {
  departments: [],
  positions: [],
  companies: [],
  branches: [],
  workSchedules: [],
  managers: [],
  groups: [
    { id: "a", name: "Şəhər Parkları" },
    { id: "b", name: "Şəhər Parkları 2" },
  ],
}

function validate(groupCell: string): ImportRow {
  const [row] = validateImportRows(
    [{ rowNumber: 2, cells: { FIN: "TEST001", Qrup: groupCell } }],
    [
      { excelColumn: "FIN", field: "finCode" },
      { excelColumn: "Qrup", field: "group" },
    ],
    masterData,
    new Map(),
    new Set(),
    defaultImportSettings
  )
  return row
}

const inGroupA = wizardDataToProfile(
  { ...defaultWizardData, employeeNumber: "EMP-000001", finCode: "TEST001", groupId: "a" },
  masterData
)

/** Runs the import's update path for an employee who is in group "a". */
async function update(groupId: string): Promise<EmployeeProfile> {
  let saved: EmployeeProfile | undefined
  const providedFields = groupId ? ["group"] : []
  const row = { severity: "info", messages: [], providedFields, mapped: { ...defaultWizardData, finCode: "TEST001", groupId } }
  await importRows([row as unknown as ImportRow], masterData, { ...defaultImportSettings, existingEmployeeStrategy: "update" }, {
    isFinTaken: async () => true,
    getEmployeeByFin: async () => inGroupA,
    isEmployeeNumberTaken: async () => false,
    addEmployeeProfile: async () => {},
    updateEmployeeProfile: async (_id, profile) => {
      saved = profile
    },
  })
  return saved!
}

describe("the group column of the employee file", () => {
  it("is recognised by its header", () => {
    for (const header of ["Qrup", " qrup ", "Group", "Группа"]) expect(suggestFieldForColumn(header)).toBe("group")
  })

  it("resolves a group by name, ignoring case and spacing", () => {
    expect(validate("  şəhər parkları 2 ").mapped.groupId).toBe("b")
  })

  it("blocks a row naming a group that does not exist, and allows a blank one", () => {
    const unknown = validate("Şəhər Parkları 3")
    expect(unknown.messages.some((m) => m.code === "GROUP_NOT_FOUND" && m.severity === "error")).toBe(true)
    expect(unknown.willImport).toBe(false)
    expect(validate("").messages.some((m) => m.code === "GROUP_NOT_FOUND")).toBe(false)
  })

  it("moves an existing employee only when the file names a group", async () => {
    expect((await update("b")).employment.groupId).toBe("b")
    expect((await update("")).employment.groupId).toBe("a")
  })

  it("is written by the export under the group's name", () => {
    const names = new Map([["a", "Şəhər Parkları"]])
    expect(profileToExportRow(inGroupA, "importTemplate", names).group).toBe("Şəhər Parkları")
  })
})
