import { describe, expect, it } from "vitest"

import { applyEditableFields, extractEditableFields } from "@/lib/employee-edit-diff"
import { filtersToSearchParams, searchParamsToFilters } from "@/lib/employee-filters-url"
import { countGroupHeadcounts, isGroupNameTaken, matchesGroupFilter } from "@/lib/employee-groups"
import { importRows } from "@/lib/employee-import/import-service"
import type { ImportRow, ImportSettings } from "@/lib/employee-import/types"
import { profileToWizardData, wizardDataToProfile, type WizardMasterData } from "@/lib/employee-wizard-mapper"
import { ALL_VALUE, NO_GROUP_VALUE, defaultEmployeeFilters } from "@/types/employee-filters"
import { defaultWizardData } from "@/types/employee-wizard"
import type { EmployeeProfile } from "@/types/employee-profile"

const groups = [{ id: "a", name: "Şəhər Parkları" }, { id: "b", name: "Aeroport İstiqaməti" }]

const masterData: WizardMasterData = {
  departments: [],
  positions: [],
  companies: [],
  branches: [],
  workSchedules: [],
  managers: [],
  groups,
}

function profileInGroup(groupId?: string): EmployeeProfile {
  return wizardDataToProfile(
    { ...defaultWizardData, employeeNumber: "EMP-000001", finCode: "TEST001", groupId: groupId ?? "" },
    masterData
  )
}

describe("isGroupNameTaken", () => {
  it("ignores case and extra spaces, with Azerbaijani letters", () => {
    expect(isGroupNameTaken("  şəhər   parkları ", groups)).toBe(true)
    expect(isGroupNameTaken("aeroport istiqaməti", groups)).toBe(true)
  })

  it("treats a numbered group as a different one", () => {
    expect(isGroupNameTaken("Şəhər Parkları 2", groups)).toBe(false)
  })

  it("lets a group keep its own name when edited", () => {
    expect(isGroupNameTaken("Şəhər Parkları", groups, "a")).toBe(false)
    expect(isGroupNameTaken("Şəhər Parkları", groups, "b")).toBe(true)
  })
})

describe("countGroupHeadcounts", () => {
  const person = (groupId?: string, employmentStatus = "active") => ({ employmentStatus, employment: { groupId } })
  const list = [
    { id: "a", name: "A", active: true },
    { id: "b", name: "B", active: true },
    { id: "old", name: "Old", active: false },
  ]

  it("counts active employees and keeps empty active groups", () => {
    expect(countGroupHeadcounts([person("a"), person("a", "terminated")], list)).toEqual([
      { id: "a", name: "A", employees: 1 },
      { id: "b", name: "B", employees: 0 },
    ])
  })

  it("shows a used archived group and puts those without a group last", () => {
    expect(countGroupHeadcounts([person("old"), person(), person("deleted")], list).slice(2)).toEqual([
      { id: "old", name: "Old", employees: 1 },
      { employees: 2 },
    ])
  })
})

describe("group filter", () => {
  it("matches everyone, one group, or only those without a group", () => {
    expect(matchesGroupFilter(undefined, ALL_VALUE)).toBe(true)
    expect(matchesGroupFilter("a", "a")).toBe(true)
    expect(matchesGroupFilter("b", "a")).toBe(false)
    expect(matchesGroupFilter(undefined, "a")).toBe(false)
    expect(matchesGroupFilter(undefined, NO_GROUP_VALUE)).toBe(true)
    expect(matchesGroupFilter("a", NO_GROUP_VALUE)).toBe(false)
  })

  it("survives the round trip through the URL", () => {
    const params = filtersToSearchParams({ ...defaultEmployeeFilters, group: "a" })
    expect(params.toString()).toBe("group=a")
    expect(searchParamsToFilters(params).group).toBe("a")
    expect(searchParamsToFilters(new URLSearchParams()).group).toBe(ALL_VALUE)
  })
})

describe("an employee's group", () => {
  it("round-trips through the form and can be changed or cleared by an edit", () => {
    const profile = profileInGroup("a")
    expect(profileToWizardData(profile, masterData).groupId).toBe("a")
    for (const next of ["b", undefined]) {
      const edited = applyEditableFields(profile, extractEditableFields(profileInGroup(next)))
      expect(edited.employment.groupId).toBe(next)
    }
  })

  it("is kept when a file import updates an existing employee", async () => {
    let saved: EmployeeProfile | undefined
    const row = {
      severity: "info",
      messages: [],
      providedFields: [],
      mapped: { ...defaultWizardData, employeeNumber: "", finCode: "TEST001" },
    } as unknown as ImportRow
    await importRows(
      [row],
      masterData,
      { existingEmployeeStrategy: "update", salaryStrategy: "keepExisting" } as ImportSettings,
      {
        isFinTaken: async () => true,
        getEmployeeByFin: async () => profileInGroup("a"),
        isEmployeeNumberTaken: async () => false,
        addEmployeeProfile: async () => {},
        updateEmployeeProfile: async (_id, profile) => {
          saved = profile
        },
      }
    )
    expect(saved?.employment.groupId).toBe("a")
  })
})
