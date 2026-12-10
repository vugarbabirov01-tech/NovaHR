import { describe, expect, it } from "vitest"

import { evaluateLeaveSplitRule } from "@/lib/leave/leave-split-rule"

describe("Art. 137.1 — a leave split needs one part of 14+ days", () => {
  it("does not warn for a request of 14 days or more", () => {
    expect(evaluateLeaveSplitRule({ requestedDays: 14, existingPartDays: [] }).requiresWarning).toBe(false)
    expect(evaluateLeaveSplitRule({ requestedDays: 21, existingPartDays: [] }).requiresWarning).toBe(false)
  })

  it("warns for a short first part", () => {
    const result = evaluateLeaveSplitRule({ requestedDays: 5, existingPartDays: [] })
    expect(result.requiresWarning).toBe(true)
    expect(result.minPartDays).toBe(14)
  })

  it("does not warn once the period already has a 14-day part", () => {
    expect(evaluateLeaveSplitRule({ requestedDays: 3, existingPartDays: [14] }).requiresWarning).toBe(false)
  })

  it("warns when the earlier parts are all short too", () => {
    expect(evaluateLeaveSplitRule({ requestedDays: 5, existingPartDays: [5, 7] }).requiresWarning).toBe(true)
  })
})
