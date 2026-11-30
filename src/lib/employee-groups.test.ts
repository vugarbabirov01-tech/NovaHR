import { describe, expect, it } from "vitest"

import { isGroupNameTaken } from "@/lib/employee-groups"

const groups = [{ id: "a", name: "Şəhər Parkları" }, { id: "b", name: "Aeroport İstiqaməti" }]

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
