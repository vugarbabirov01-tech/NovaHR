import { describe, expect, it } from "vitest"

import { checkNewPassword } from "@/lib/auth/password-policy"

const ctx = { email: "ayse.demo@example.com", oldPassword: "OldPass12345" }

describe("checkNewPassword", () => {
  it("accepts a long password with letters and digits", () => expect(checkNewPassword("Mavi-Dəniz-2026", ctx)).toBeNull())
  it("rejects short, letter-only/digit-only, unchanged and e-mail-derived passwords", () => {
    expect(checkNewPassword("Ab1", ctx)).toBe("tooShort")
    expect(checkNewPassword("onlyletterslong", ctx)).toBe("needsLetterAndDigit")
    expect(checkNewPassword("1234567890123", ctx)).toBe("needsLetterAndDigit")
    expect(checkNewPassword("OldPass12345", ctx)).toBe("sameAsOld")
    expect(checkNewPassword("ayse.demo-2026", ctx)).toBe("containsEmail")
  })
})
