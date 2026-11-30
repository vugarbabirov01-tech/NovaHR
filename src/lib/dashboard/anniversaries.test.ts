import { describe, expect, it } from "vitest"

import { upcomingMilestone } from "@/lib/dashboard/anniversaries"

const TODAY = new Date(2026, 10, 30) // 30 November 2026
const hired = (hireDate: string, actualStartDate?: string) => upcomingMilestone({ hireDate, actualStartDate }, TODAY)

describe("upcomingMilestone", () => {
  it("finds a fifth-year step inside the window", () => {
    expect(hired("2021-12-12")).toEqual({ years: 5, date: "2026-12-12", daysUntil: 12 })
    expect(hired("2011-12-12")?.years).toBe(15)
  })

  it("counts today as zero days and drops yesterday", () => {
    expect(hired("2016-11-30")).toEqual({ years: 10, date: "2026-11-30", daysUntil: 0 })
    expect(hired("2016-11-29")).toBeUndefined()
  })

  it("includes the last day of the window only", () => {
    expect(hired("2022-01-29")?.daysUntil).toBe(60)
    expect(hired("2022-01-30")).toBeUndefined()
  })

  it("ignores ordinary years and people who have just started", () => {
    expect(hired("2020-12-12")).toBeUndefined()
    expect(hired("2026-12-12")).toBeUndefined()
    expect(hired("2026-06-03")).toBeUndefined()
  })

  it("counts from the actual start, not the later hire date", () => {
    expect(hired("2021-12-12", "2016-12-05")).toEqual({ years: 10, date: "2026-12-05", daysUntil: 5 })
    expect(hired("2021-12-12", "2017-03-01")).toBeUndefined()
  })

  it("does not guess a day for a year-only start", () => {
    expect(hired("2021-01-10", "2012")).toBeUndefined()
  })

  it("moves a 29 February start to 1 March", () => {
    expect(upcomingMilestone({ hireDate: "2012-02-29" }, new Date(2027, 1, 20))?.date).toBe("2027-03-01")
  })

  it("returns nothing for a missing date", () => {
    expect(hired("")).toBeUndefined()
  })
})
