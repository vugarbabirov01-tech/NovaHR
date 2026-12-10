// Credential check + brute-force protection. Pure server logic with no
// cookie/redirect handling, so it can be tested against a sandbox database
// (see login-service.test.ts); actions.ts wires it to the session cookie.

import type { PrismaClientOrTransaction } from "@/lib/prisma"
import { hashPassword, verifyPassword } from "@/lib/auth/password-hash"
import { AuthAuditAction, recordAuthAudit } from "@/lib/auth/auth-audit"
import { countAuthAuditEntries } from "@/repositories/auth-audit-log-repository"
import { findUserByEmail } from "@/repositories/user-repository"
import type { User } from "@/repositories/user-repository"

export const MAX_FAILED_ATTEMPTS_PER_ACCOUNT = 5
export const MAX_FAILED_ATTEMPTS_PER_IP = 20
export const LOCKOUT_WINDOW_MS = 15 * 60 * 1000

export type LoginResult =
  | { ok: true; user: User }
  | { ok: false; reason: "invalid" | "locked" }

// Verified against when the e-mail is unknown, so a wrong e-mail takes as
// long as a wrong password and does not reveal which accounts exist.
let dummyHashPromise: Promise<string> | null = null
const dummyHash = () => (dummyHashPromise ??= hashPassword("not-a-real-password"))

export async function authenticate(
  input: { email: string; password: string; ipAddress?: string },
  client?: PrismaClientOrTransaction
): Promise<LoginResult> {
  const email = input.email.trim().toLowerCase()
  const since = new Date(Date.now() - LOCKOUT_WINDOW_MS)
  const failed = AuthAuditAction.LoginFailed

  const accountFailures = await countAuthAuditEntries({ action: failed, targetId: email, since }, client)
  const ipFailures = input.ipAddress ? await countAuthAuditEntries({ action: failed, ipAddress: input.ipAddress, since }, client) : 0
  if (accountFailures >= MAX_FAILED_ATTEMPTS_PER_ACCOUNT || ipFailures >= MAX_FAILED_ATTEMPTS_PER_IP) {
    return { ok: false, reason: "locked" }
  }

  const user = await findUserByEmail(email, client)
  const passwordOk = await verifyPassword(input.password, user?.passwordHash ?? (await dummyHash()))

  if (!user || !user.active || !passwordOk) {
    await recordAuthAudit(
      {
        actorUserId: user?.id ?? null,
        action: failed,
        targetType: "LoginAttempt",
        targetId: email,
        metadata: { reason: !user ? "unknown_email" : !user.active ? "inactive" : "wrong_password" },
        ipAddress: input.ipAddress,
      },
      client
    )
    return { ok: false, reason: "invalid" }
  }

  return { ok: true, user }
}
