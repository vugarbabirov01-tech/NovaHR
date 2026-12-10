import { describe, expect, it } from "vitest"

import { AZ_LABOUR_CODE_LEAVE_RULES } from "@/lib/leave/leave-labour-code-rules"
import { resolveAnnualLeaveEntitlement, resolveLeaveEligibility } from "@/lib/leave/leave-policy-resolution-service"
import type { EmployeeProfile } from "@/types/employee-profile"

const NOW = new Date("2026-11-26T00:00:00Z")
const { DISABLED_EMPLOYEE_LEAVE_DAYS: DISABLED, SPECIAL_SERVICE_LEAVE_DAYS: VETERAN } = AZ_LABOUR_CODE_LEAVE_RULES

function profile(labourLaw: Partial<EmployeeProfile["labourLaw"]>): EmployeeProfile {
  return {
    personal: { gender: "male", dateOfBirth: "1980-01-01" },
    employment: { hireDate: "2010-01-01" },
    labourLaw: {
      children: [],
      hasDisability: false,
      hazardousWork: false,
      undergroundWork: false,
      hasCollectiveAgreementLeave: false,
      companyAdditionalLeaveDays: 0,
      previousWorkExperience: { years: 0, months: 0, days: 0 },
      ...labourLaw,
    },
  } as unknown as EmployeeProfile
}

const resolve = (labourLaw: Partial<EmployeeProfile["labourLaw"]>) =>
  resolveAnnualLeaveEntitlement(profile(labourLaw), NOW)

describe("special-status base leave", () => {
  it("gives a disabled employee and a veteran their own figures", () => {
    expect(resolve({ hasDisability: true }).totalDays).toBe(DISABLED)
    expect(resolve({ veteranStatus: "warVeteran" }).totalDays).toBe(VETERAN)
  })

  it("gives someone who is both the larger figure only", () => {
    const both = resolve({ hasDisability: true, veteranStatus: "warVeteran" })
    expect(both.totalDays).toBe(Math.max(DISABLED, VETERAN))
    expect(both.components.map((c) => c.article)).toEqual(["Art. 120"])
  })

  it("does not stack seniority on a special-status base", () => {
    // 16 years here would add days to an ordinary base.
    expect(resolve({ hasDisability: true }).components).toHaveLength(1)
    expect(resolve({}).components.length).toBeGreaterThan(1)
  })
})

describe("Art. 117 — women with children", () => {
  const woman = (children: { dateOfBirth: string; hasDisability: boolean }[]) =>
    resolveAnnualLeaveEntitlement(
      { ...profile({ children: children.map((c, i) => ({ id: String(i), fullName: "x", ...c })) }), personal: { gender: "female", dateOfBirth: "1985-01-01" } } as unknown as EmployeeProfile,
      NOW
    )
  const art117 = (e: ReturnType<typeof woman>) => e.components.find((c) => c.article === "Art. 117")?.days

  it("gives 5 days for a disabled child under 18, including a 16-17 year old", () => {
    expect(art117(woman([{ dateOfBirth: "2018-05-01", hasDisability: true }]))).toBe(5)
    expect(art117(woman([{ dateOfBirth: "2009-06-01", hasDisability: true }]))).toBe(5) // 17
  })

  it("stops at 18, and ignores a non-disabled teenager", () => {
    expect(art117(woman([{ dateOfBirth: "2008-01-01", hasDisability: true }]))).toBeUndefined() // 18
    expect(art117(woman([{ dateOfBirth: "2010-01-01", hasDisability: false }]))).toBeUndefined()
  })

  it("gives 2 days for two children under 14 and 5 for three or more", () => {
    const kid = { dateOfBirth: "2020-01-01", hasDisability: false }
    expect(art117(woman([kid, kid]))).toBe(2)
    expect(art117(woman([kid, kid, kid]))).toBe(5)
  })

  it("does not stack: three children plus a disabled child gives 5, not 10", () => {
    const kid = { dateOfBirth: "2020-01-01", hasDisability: false }
    expect(art117(woman([kid, kid, { dateOfBirth: "2019-01-01", hasDisability: true }]))).toBe(5)
  })

  it("is withheld from a disabled or veteran woman (Art. 117.4)", () => {
    const kid = { dateOfBirth: "2020-01-01", hasDisability: false }
    const withStatus = (extra: object) =>
      resolveAnnualLeaveEntitlement(
        { ...profile({ ...extra, children: [kid, kid, kid].map((c, i) => ({ id: String(i), fullName: "x", ...c })) }), personal: { gender: "female", dateOfBirth: "1985-01-01" } } as unknown as EmployeeProfile,
        NOW
      )
    expect(withStatus({ hasDisability: true }).components.some((c) => c.article === "Art. 117")).toBe(false)
    expect(withStatus({ veteranStatus: "warVeteran" }).components.some((c) => c.article === "Art. 117")).toBe(false)
  })
})

describe("Art. 117.2-117.3 — who qualifies and until when", () => {
  const kids = (...dobs: string[]) => dobs.map((dateOfBirth, i) => ({ id: String(i), fullName: "x", dateOfBirth, hasDisability: false }))
  const days = (gender: string, labourLaw: Partial<EmployeeProfile["labourLaw"]>, asOf = NOW) =>
    resolveAnnualLeaveEntitlement(
      { ...profile(labourLaw), personal: { gender, dateOfBirth: "1985-01-01" } } as unknown as EmployeeProfile,
      asOf
    ).components.find((c) => c.article === "Art. 117")?.days

  it("keeps the right to the end of the calendar year in which a child turns 14", () => {
    const children = kids("2012-03-01", "2020-01-01", "2021-01-01") // eldest turned 14 on 2026-03-01
    expect(days("female", { children })).toBe(5)
    expect(days("female", { children }, new Date("2027-01-02T00:00:00Z"))).toBe(2)
  })

  it("extends the right to a single father and to an adoptive parent, but not to other men", () => {
    const children = kids("2020-01-01", "2021-01-01")
    expect(days("male", { children })).toBeUndefined()
    expect(days("male", { children, isSingleParent: true })).toBe(2)
    expect(days("male", { children, isAdoptiveParent: true })).toBe(2)
  })
})

describe("Art. 136.2 — one longer addition, not both", () => {
  // Hired in 2026, so only previous experience counts towards seniority.
  const withPrior = (years: number, hazardous: boolean) =>
    resolveAnnualLeaveEntitlement(
      { ...profile({ hazardousWork: hazardous, previousWorkExperience: { years, months: 0, days: 0 } }), employment: { hireDate: "2026-06-01" } } as unknown as EmployeeProfile,
      NOW
    )
  const articles = (e: ReturnType<typeof withPrior>) => e.components.map((c) => c.article)

  it("adds the hazardous-work 6 days when it is longer than seniority", () => {
    const e = withPrior(5, true) // seniority 2
    expect(e.totalDays).toBe(21 + 6)
    expect(articles(e)).not.toContain("Art. 116")
  })

  it("adds the seniority days when they are the longer, and never both", () => {
    const e = withPrior(16, true) // seniority 6, hazardous 6
    expect(e.components.filter((c) => c.article === "Art. 115" || c.article === "Art. 116")).toHaveLength(1)
    expect(e.totalDays).toBe(21 + 6)
    expect(withPrior(16, false).totalDays).toBe(21 + 6)
  })
})

describe("Art. 118 — pedagogical staff", () => {
  it("gives a teacher 56 days and a coach or preschool worker 42, instead of the generic base", () => {
    expect(resolve({ professionalCategory: "teacher" }).totalDays).toBe(56)
    expect(resolve({ professionalCategory: "coachOrPreschoolStaff" }).totalDays).toBe(42)
    expect(resolve({ professionalCategory: "teacher" }).components.map((c) => c.article)).toEqual(["Art. 118"])
  })
})

describe("Art. 131 — first-year wait exceptions", () => {
  const eligibility = (labourLaw: Partial<EmployeeProfile["labourLaw"]>) =>
    resolveLeaveEligibility(
      { ...profile(labourLaw), employment: { hireDate: "2026-10-01" } } as unknown as EmployeeProfile,
      NOW
    )

  it("warns an ordinary new hire, but not a disabled or pregnant one", () => {
    expect(eligibility({}).requiresWarning).toBe(true)
    expect(eligibility({ hasDisability: true }).requiresWarning).toBe(false)
    expect(eligibility({ isPregnant: true }).requiresWarning).toBe(false)
  })
})
