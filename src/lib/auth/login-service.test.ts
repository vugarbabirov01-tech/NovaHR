import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { hashPassword } from "@/lib/auth/password-hash"
import { authenticate, MAX_FAILED_ATTEMPTS_PER_ACCOUNT, MAX_FAILED_ATTEMPTS_PER_IP } from "@/lib/auth/login-service"
import { createAuthTestSandbox, type AuthSandbox } from "@/lib/auth/test-sandbox-db"
import { createUser, setUserActive } from "@/repositories/user-repository"

describe("authenticate", () => {
  let sandbox: AuthSandbox
  const PASSWORD = "Correct-Horse-42"

  beforeAll(async () => {
    sandbox = createAuthTestSandbox()
    const passwordHash = await hashPassword(PASSWORD)
    for (const email of ["ok@test.local", "locked@test.local", "inactive@test.local", "iplock@test.local"]) {
      await createUser({ email, passwordHash, fullName: email }, sandbox.client)
    }
    const inactive = await sandbox.client.user.findUniqueOrThrow({ where: { email: "inactive@test.local" } })
    await setUserActive(inactive.id, false, sandbox.client)
  }, 120_000)
  afterAll(async () => sandbox.cleanup())

  it("accepts the right password (e-mail case/space-insensitive)", async () => {
    const result = await authenticate({ email: "  OK@Test.Local ", password: PASSWORD }, sandbox.client)
    expect(result.ok).toBe(true)
  })

  it("rejects a wrong password and an unknown e-mail the same way, and audits both", async () => {
    expect(await authenticate({ email: "ok@test.local", password: "nope" }, sandbox.client)).toEqual({ ok: false, reason: "invalid" })
    expect(await authenticate({ email: "ghost@test.local", password: PASSWORD }, sandbox.client)).toEqual({ ok: false, reason: "invalid" })
    const rows = await sandbox.client.authAuditLogEntry.findMany({ where: { action: "auth.login_failed", targetId: { in: ["ok@test.local", "ghost@test.local"] } } })
    expect(rows.length).toBe(2)
  })

  it("rejects a deactivated user even with the right password", async () => {
    expect(await authenticate({ email: "inactive@test.local", password: PASSWORD }, sandbox.client)).toEqual({ ok: false, reason: "invalid" })
  })

  it("locks the account after repeated failures, even for the correct password", async () => {
    for (let i = 0; i < MAX_FAILED_ATTEMPTS_PER_ACCOUNT; i++) {
      expect((await authenticate({ email: "locked@test.local", password: "bad" }, sandbox.client)).ok).toBe(false)
    }
    expect(await authenticate({ email: "locked@test.local", password: PASSWORD }, sandbox.client)).toEqual({ ok: false, reason: "locked" })
  })

  it("locks an IP after too many failures across accounts", async () => {
    for (let i = 0; i < MAX_FAILED_ATTEMPTS_PER_IP; i++) {
      await authenticate({ email: `nobody${i}@test.local`, password: "bad", ipAddress: "203.0.113.9" }, sandbox.client)
    }
    expect(await authenticate({ email: "iplock@test.local", password: PASSWORD, ipAddress: "203.0.113.9" }, sandbox.client)).toEqual({ ok: false, reason: "locked" })
    expect((await authenticate({ email: "iplock@test.local", password: PASSWORD, ipAddress: "198.51.100.1" }, sandbox.client)).ok).toBe(true)
  })
})
