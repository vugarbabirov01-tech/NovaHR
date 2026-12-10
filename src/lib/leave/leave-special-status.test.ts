import { describe, expect, it } from "vitest"

import { AZ_LABOUR_CODE_LEAVE_RULES } from "@/lib/leave/leave-labour-code-rules"
import { resolveAnnualLeaveEntitlement } from "@/lib/leave/leave-policy-resolution-service"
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
