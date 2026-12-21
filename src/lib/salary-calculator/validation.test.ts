import { describe, expect, it } from "vitest"

import { describeConfigChanges } from "@/lib/salary-calculator/changes"
import { DEFAULT_SALARY_CALCULATOR_CONFIG as defaults, type SalaryCalculatorConfig } from "@/lib/salary-calculator/config"
import { validateCalculatorConfig, withDefaults } from "@/lib/salary-calculator/validation"

const clone = (): SalaryCalculatorConfig => structuredClone(defaults)

describe("calculator settings validation", () => {
  it("accepts the Excel defaults", () => {
    expect(validateCalculatorConfig(defaults)).toMatchObject({ ok: true })
  })

  it("rejects broken values", () => {
    const c = clone()
    c.categories[0].base = Number.NaN
    expect(validateCalculatorConfig(c).ok).toBe(false)

    const backwards = clone()
    backwards.categories.find((x) => x.name === "İşçi")!.staj.bands[1] = { min: 5, max: 2, values: {} }
    expect(validateCalculatorConfig(backwards)).toMatchObject({ ok: false })

    const unknown = clone()
    unknown.positionCategories["bağban"] = "Yoxdur"
    expect(validateCalculatorConfig(unknown)).toMatchObject({ ok: false })

    const duplicate = clone()
    duplicate.categories.push(structuredClone(duplicate.categories[1]))
    expect(validateCalculatorConfig(duplicate)).toMatchObject({ ok: false })

    const badRule = clone()
    badRule.departmentRules.push({ coefficientDepartment: "Əsas Əməliyyatlar" })
    expect(validateCalculatorConfig(badRule)).toMatchObject({ ok: false })
  })

  it("fills settings added later from the defaults", () => {
    const { capAtMaximum: _drop, ...older } = clone()
    expect(withDefaults(older).capAtMaximum).toBe(false)
    expect(withDefaults(null)).toEqual(defaults)
  })
})

describe("settings change history", () => {
  it("lists what changed in words, tables as a whole", () => {
    const after = clone()
    const gozetci = after.categories.find((c) => c.name === "Gözətçi")!
    gozetci.base = 700
    gozetci.staj.enabled = false
    after.categories.find((c) => c.name === "İşçi")!.staj.bands[1].values["Əsas Əməliyyatlar"] = 1.07
    after.positionCategories["bağban"] = "Usta"
    after.capAtMaximum = true
    expect(describeConfigChanges(defaults, after)).toEqual([
      { subject: "", field: "capAtMaximum", from: "false", to: "true" },
      { subject: "İşçi", field: "stajTable" },
      { subject: "Gözətçi", field: "base", from: "650", to: "700" },
      { subject: "Gözətçi", field: "stajEnabled", from: "true", to: "false" },
      { subject: "bağban", field: "positionCategory", from: "İşçi", to: "Usta" },
    ])
    expect(describeConfigChanges(defaults, clone())).toEqual([])
  })
})
