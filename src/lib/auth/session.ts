// Server-side session handling: cookie <-> UserSession row. Only import this
// from Server Components, Server Actions and route handlers (never from
// middleware — that one uses session-token.ts alone).

import { randomUUID } from "node:crypto"
import { cache } from "react"
import { cookies } from "next/headers"

import { redirect } from "@/i18n/navigation"
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, signSessionToken, verifySessionToken } from "@/lib/auth/session-token"
import { createUserSession, findLiveSessionByJti, revokeSessionByJti } from "@/repositories/user-session-repository"
import { markLoggedIn } from "@/repositories/user-repository"
import { findActiveAssignmentsWithRoleForUser } from "@/repositories/user-role-assignment-repository"

export interface AuthSession {
  jti: string
  user: { id: string; email: string; fullName: string; mustChangePassword: boolean }
  roles: { key: string; name: string; scopeType: string; scopeId: string | null }[]
}

export async function startSession(userId: string, meta: { ipAddress?: string; userAgent?: string }): Promise<void> {
  const jti = randomUUID()
  const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000)
  await createUserSession({ userId, jti, expiresAt, ...meta })
  await markLoggedIn(userId)

  const token = await signSessionToken({ userId, jti }, expiresAt)
  const store = await cookies()
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  })
}

/** The current logged-in session, or null. Re-checks the database on every
 * request, so logout / forced logout / a deactivated user take effect at
 * once even though the JWT itself is still validly signed. */
export const getSession = cache(async (): Promise<AuthSession | null> => {
  const store = await cookies()
  const payload = await verifySessionToken(store.get(SESSION_COOKIE)?.value)
  if (!payload) return null

  const row = await findLiveSessionByJti(payload.jti)
  if (!row || row.userId !== payload.userId || !row.user.active) return null

  const assignments = await findActiveAssignmentsWithRoleForUser(row.userId)
  return {
    jti: row.jti,
    user: { id: row.user.id, email: row.user.email, fullName: row.user.fullName, mustChangePassword: row.user.mustChangePassword },
    roles: assignments.map((a) => ({ key: a.role.key, name: a.role.name, scopeType: a.scopeType, scopeId: a.scopeId })),
  }
})

/** For pages/layouts: redirects to the login page when nobody is signed in,
 * and to the change-password page while a temporary password is in use. */
export async function requireSession(locale: string, options: { allowMustChangePassword?: boolean } = {}): Promise<AuthSession> {
  const session = await getSession()
  if (!session) return redirect({ href: "/login", locale })
  if (session.user.mustChangePassword && !options.allowMustChangePassword) return redirect({ href: "/change-password", locale })
  return session
}

export async function endSession(): Promise<string | null> {
  const store = await cookies()
  const payload = await verifySessionToken(store.get(SESSION_COOKIE)?.value)
  if (payload) await revokeSessionByJti(payload.jti)
  store.delete(SESSION_COOKIE)
  return payload?.userId ?? null
}
