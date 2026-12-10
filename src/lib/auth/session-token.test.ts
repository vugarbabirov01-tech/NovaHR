import { SignJWT } from "jose"
import { afterEach, beforeEach, describe, expect, it } from "vitest"

import { signSessionToken, verifySessionToken } from "@/lib/auth/session-token"

const SECRET = "test-secret-test-secret-test-secret-123456"
const original = process.env.AUTH_SECRET

beforeEach(() => {
  process.env.AUTH_SECRET = SECRET
})
afterEach(() => {
  process.env.AUTH_SECRET = original
})

describe("session token", () => {
  it("round-trips user id and jti", async () => {
    const token = await signSessionToken({ userId: "u1", jti: "j1" }, new Date(Date.now() + 60_000))
    expect(await verifySessionToken(token)).toEqual({ userId: "u1", jti: "j1" })
  })

  it("rejects a tampered token", async () => {
    const token = await signSessionToken({ userId: "u1", jti: "j1" }, new Date(Date.now() + 60_000))
    const [h, p, s] = token.split(".")
    const forgedPayload = Buffer.from(JSON.stringify({ sub: "admin", jti: "j1", exp: 9999999999 })).toString("base64url")
    expect(await verifySessionToken(`${h}.${forgedPayload}.${s}`)).toBeNull()
    expect(p).not.toBe(forgedPayload)
  })

  it("rejects an expired token", async () => {
    const token = await new SignJWT({}).setProtectedHeader({ alg: "HS256" }).setSubject("u1").setJti("j1").setExpirationTime(Math.floor(Date.now() / 1000) - 10).sign(new TextEncoder().encode(SECRET))
    expect(await verifySessionToken(token)).toBeNull()
  })

  it("rejects a token signed with another secret", async () => {
    const token = await signSessionToken({ userId: "u1", jti: "j1" }, new Date(Date.now() + 60_000))
    process.env.AUTH_SECRET = "another-secret-another-secret-another-123456"
    expect(await verifySessionToken(token)).toBeNull()
  })

  it("returns null for a missing token, and throws when AUTH_SECRET is not configured", async () => {
    expect(await verifySessionToken(undefined)).toBeNull()
    delete process.env.AUTH_SECRET
    await expect(verifySessionToken("x.y.z")).rejects.toThrow(/AUTH_SECRET/)
  })
})
