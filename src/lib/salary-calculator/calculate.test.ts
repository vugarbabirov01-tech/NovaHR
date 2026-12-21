import { describe, expect, it } from "vitest"

import {
  calculateRecommendation,
  categoryForPosition,
  coefficientDepartmentFor,
  countSubordinates,
  wholeYearsOfService,
  type CalculationInput,
} from "@/lib/salary-calculator/calculate"
import { DEFAULT_SALARY_CALCULATOR_CONFIG as config, type SalaryCalculatorConfig } from "@/lib/salary-calculator/config"

const ESAS = "Əsas Əməliyyatlar"
const calc = (input: Partial<CalculationInput>, cfg: SalaryCalculatorConfig = config) =>
  calculateRecommendation({ category: "İşçi", coefficientDepartment: ESAS, tenureYears: 0, headcount: 0, ...input }, cfg)

describe("salary recommendation (Excel defaults)", () => {
  it("gives a new worker the new-employee base", () => {
    expect(calc({ tenureYears: 0 }).recommended).toBe(650)
    expect(calc({ category: "Gözətçi", tenureYears: 0 }).recommended).toBe(650)
  })

  it("adds the staj increase for the worker table of Əsas Əməliyyatlar", () => {
    expect(calc({ tenureYears: 3 }).recommended).toBe(735) // 700 × 1.05
    expect(calc({ tenureYears: 12 }).recommended).toBe(910) // 700 × 1.3
    expect(calc({ tenureYears: 20 }).recommended).toBe(1050) // 700 × 1.5
    expect(calc({ tenureYears: 3, coefficientDepartment: "HR Departamenti" }).recommended).toBe(735)
    expect(calc({ tenureYears: 20, coefficientDepartment: "HR Departamenti" }).recommended).toBe(945) // 1.35
  })

  it("adds increases rather than multiplying them", () => {
    // Menecer, 5 years (1.05), 30 people (1.2), F9 (1.05): 1000 + 50 + 200 + 50
    const r = calc({ category: "Menecer", tenureYears: 5, headcount: 30, distinction: "F9" })
    expect(r).toMatchObject({ base: 1000, stajCoefficient: 1.05, headcountCoefficient: 1.2, distinctionCoefficient: 1.05 })
    expect(r.recommended).toBe(1300)
  })

  it("applies the headcount table only to leader categories", () => {
    expect(calc({ category: "İşçi", tenureYears: 1, headcount: 40 }).headcountCoefficient).toBe(1)
    expect(calc({ category: "Usta", tenureYears: 1, headcount: 40 }).headcountCoefficient).toBe(1)
    expect(calc({ category: "Sahə nəzarətçisi", tenureYears: 1, headcount: 15 }).headcountCoefficient).toBe(1.2)
    expect(calc({ category: "Layihə rəhbəri", tenureYears: 1, headcount: 260 }).headcountCoefficient).toBe(1.6)
  })

  it("gives a Briqadir the headcount increase only after more than 2 years", () => {
    expect(calc({ category: "Briqadir", tenureYears: 2, headcount: 15 }).headcountCoefficient).toBe(1)
    expect(calc({ category: "Briqadir", tenureYears: 3, headcount: 15 }).headcountCoefficient).toBe(1.15)
  })

  it("raises no headcount coefficient outside Nəqliyyat and Əsas Əməliyyatlar", () => {
    expect(calc({ category: "Menecer", tenureYears: 1, headcount: 30, coefficientDepartment: "İT departamenti" }).headcountCoefficient).toBe(1)
  })

  it("takes the licence base for drivers and the real salary for Digər", () => {
    expect(calc({ category: "Sürücü", licence: "D", tenureYears: 1 }).base).toBe(900)
    expect(calc({ category: "Digər", realSalary: 1234, tenureYears: 1 }).recommended).toBe(1234)
  })

  it("gives no recommendation it cannot work out", () => {
    expect(calc({ category: undefined }).recommended).toBeUndefined()
    expect(calc({ category: undefined }).warnings).toContain("noCategory")
    expect(calc({ category: "Nəsə" }).warnings).toContain("unknownCategory")
    expect(calc({ category: "Rəhbərlik" }).warnings).toContain("noBase")
    expect(calc({ tenureYears: 1, distinction: "Z" }).recommended).toBeUndefined()
  })

  it("falls back to 1 above the last staj band, as the Excel does", () => {
    expect(calc({ tenureYears: 31 }).stajCoefficient).toBe(1)
  })

  it("flags a recommendation above the maximum and caps it only when asked", () => {
    const input = { category: "Usta", tenureYears: 20, distinction: "F" }
    expect(calc(input)).toMatchObject({ recommended: 1440, capped: false, warnings: ["aboveMaximum"] })
    expect(calc(input, { ...config, capAtMaximum: true })).toMatchObject({ recommended: 1100, capped: true })
  })

  it("uses individual overrides", () => {
    const r = calc({ category: "Gözətçi", tenureYears: 8, overrides: { stajCoefficient: 1 } })
    expect(r).toMatchObject({ recommended: 650, overridden: true })
    expect(calc({ tenureYears: 8, overrides: { recommended: 999.999 } }).recommended).toBe(1000)
    expect(calc({ tenureYears: 8, overrides: { category: "Usta" } }).base).toBe(800)
  })

  it("follows changed settings", () => {
    const changed: SalaryCalculatorConfig = {
      ...config,
      categories: config.categories.map((c) => (c.name === "Gözətçi" ? { ...c, base: 700, staj: { ...c.staj, enabled: false } } : c)),
    }
    expect(calc({ category: "Gözətçi", tenureYears: 8 }, changed).recommended).toBe(700)
  })
})

describe("calculator inputs from Nova", () => {
  it("counts whole years of service on the anniversary", () => {
    const asOf = new Date("2026-12-21T00:00:00Z")
    expect(wholeYearsOfService("2018-12-21", asOf)).toBe(8)
    expect(wholeYearsOfService("2018-12-22", asOf)).toBe(7)
    expect(wholeYearsOfService("2015", asOf)).toBe(11)
    expect(wholeYearsOfService("2027-01-01", asOf)).toBe(0)
    expect(wholeYearsOfService(undefined, asOf)).toBe(0)
  })

  it("counts active subordinates at every level and survives a loop", () => {
    const counts = countSubordinates([
      { id: "m", managerId: null, active: true },
      { id: "b1", managerId: "m", active: true },
      { id: "w1", managerId: "b1", active: true },
      { id: "w2", managerId: "b1", active: false },
      { id: "w3", managerId: "w2", active: true },
      { id: "x", managerId: "y", active: true },
      { id: "y", managerId: "x", active: true },
    ])
    expect(counts.get("m")).toBe(2) // b1, w1 — w2 left, and so does the branch below w2
    expect(counts.get("b1")).toBe(1)
    expect(counts.get("w1")).toBe(0)
    expect(counts.get("x")).toBe(1)
  })

  it("maps positions to categories across spelling variants", () => {
    expect(categoryForPosition(config, "Maşınist")).toBe("İşçi")
    expect(categoryForPosition(config, "  briqadir ")).toBe("Briqadir")
    expect(categoryForPosition(config, "Mühəndis – Energetik")).toBe("Usta")
    expect(categoryForPosition(config, "Kosmonavt")).toBeUndefined()
  })

  it("sends drivers to Nəqliyyat and everyone else to the default", () => {
    expect(coefficientDepartmentFor(config, { position: "Sürücü", department: "Yaşıllıq" })).toBe("Nəqliyyat Departamenti")
    expect(coefficientDepartmentFor(config, { position: "Bağban", department: "Yaşıllıq" })).toBe(ESAS)
    const withRule = { ...config, departmentRules: [...config.departmentRules, { novaDepartment: "Təchizat", coefficientDepartment: "Maliyyə Departamenti" }] }
    expect(coefficientDepartmentFor(withRule, { position: "Anbardar", department: "Təchizat" })).toBe("Maliyyə Departamenti")
  })
})
