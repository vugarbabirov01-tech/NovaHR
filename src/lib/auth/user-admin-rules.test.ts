import { describe, expect, it } from "vitest"

import { checkNewPassword } from "@/lib/auth/password-policy"
import { ROLE_DEFINITIONS } from "@/lib/auth/role-permission-matrix"
import { generateTemporaryPassword, isRoleKey, isValidEmail, normalizeEmail, ROLE_SCOPE_KIND } from "@/lib/auth/user-admin-rules"

describe("temporary passwords", () => {
  it("always satisfy the password policy and avoid look-alike characters", () => {
    for (let i = 0; i < 200; i++) {
      const password = generateTemporaryPassword()
      expect(password).toHaveLength(12)
      expect(checkNewPassword(password, { email: "someone@example.com" })).toBeNull()
      expect(password).not.toMatch(/[0O1lI]/)
    }
  })

  it("are not repeated", () => {
    expect(new Set(Array.from({ length: 50 }, generateTemporaryPassword)).size).toBe(50)
  })
})

describe("role scope kinds", () => {
  it("cover every role, and match the service-layer rules", () => {
    expect(Object.keys(ROLE_SCOPE_KIND).sort()).toEqual(Object.keys(ROLE_DEFINITIONS).sort())
    expect(ROLE_SCOPE_KIND.SUPER_ADMIN).toBe("GLOBAL")
    expect(ROLE_SCOPE_KIND.TABELCI).toBe("BRANCH")
  })

  it("recognises role keys", () => {
    expect(isRoleKey("TABELCI")).toBe(true)
    expect(isRoleKey("ROOT")).toBe(false)
  })
})

describe("e-mail handling", () => {
  it("normalizes and validates", () => {
    expect(normalizeEmail("  A.B@Example.COM ")).toBe("a.b@example.com")
    expect(isValidEmail("a@b.co")).toBe(true)
    expect(isValidEmail("a@b")).toBe(false)
    expect(isValidEmail("a b@c.de")).toBe(false)
  })
})
