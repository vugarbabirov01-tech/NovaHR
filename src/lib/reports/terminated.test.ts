import { describe, expect, it } from "vitest"
import { asksForTerminated, terminationDetails } from "@/lib/reports/terminated"
import type { EmployeeProfile } from "@/types/employee-profile"

const profile = (employmentStatus: string) =>
  ({
    employmentStatus,
    employment: {
      history: [
        { type: "termination", date: "2026-10-31", description: "Reason: end-of-contract. Last working day: 2026-10-30." },
      ],
    },
  }) as unknown as EmployeeProfile

describe("former employees in reports", () => {
  it("are included only when the report asks for that status", () => {
    expect(asksForTerminated([])).toBe(false)
    expect(asksForTerminated([{ field: "employmentStatus", operator: "notEquals", value: "terminated" }])).toBe(false)
    expect(asksForTerminated([{ field: "employmentStatus", operator: "equals", value: "terminated" }])).toBe(true)
  })

  it("reads the date and reason from the history entry", () => {
    expect(terminationDetails(profile("terminated"))).toEqual({ date: "2026-10-31", reason: "end-of-contract" })
    expect(terminationDetails(profile("active"))).toEqual({ date: "", reason: "" })
  })
})
