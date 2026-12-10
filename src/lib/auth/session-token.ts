// Signed session cookie (JWT, HS256). Edge-safe on purpose — middleware.ts
// imports this file, and the Edge runtime has no Prisma. It therefore only
// proves "this token was issued by us and has not expired"; whether the
// session was REVOKED (logout, forced logout, deactivated user) is checked
// against the UserSession table in session.ts, on the server, on every read.

import { SignJWT, jwtVerify } from "jose"

export const SESSION_COOKIE = "nova_session"
/** Absolute lifetime of a login. A new login is required afterwards. */
export const SESSION_MAX_AGE_SECONDS = 12 * 60 * 60

export interface SessionTokenPayload {
  userId: string
  jti: string
}

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET
  if (!secret || secret.length < 32) {
    // Fail loudly: a missing secret must never silently mean "unsigned".
    throw new Error("AUTH_SECRET is not set (or shorter than 32 characters) — set it in .env / the server environment.")
  }
  return new TextEncoder().encode(secret)
}

export async function signSessionToken(payload: SessionTokenPayload, expiresAt: Date): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setJti(payload.jti)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(secretKey())
}

/** Returns null for any bad/expired/tampered token; a missing AUTH_SECRET
 * still throws (configuration error, not a bad token). */
export async function verifySessionToken(token: string | undefined): Promise<SessionTokenPayload | null> {
  if (!token) return null
  const key = secretKey()
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] })
    if (!payload.sub || !payload.jti) return null
    return { userId: payload.sub, jti: payload.jti }
  } catch {
    return null
  }
}
