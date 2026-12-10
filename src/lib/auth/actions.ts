"use server"

import { headers } from "next/headers"

import { redirect } from "@/i18n/navigation"
import { hashPassword, verifyPassword } from "@/lib/auth/password-hash"
import { checkNewPassword, type PasswordProblem } from "@/lib/auth/password-policy"
import { authenticate } from "@/lib/auth/login-service"
import { AuthAuditAction, recordAuthAudit } from "@/lib/auth/auth-audit"
import { endSession, getSession, startSession } from "@/lib/auth/session"
import { findUserById, markPasswordChanged } from "@/repositories/user-repository"
import { revokeAllSessionsForUser } from "@/repositories/user-session-repository"

export type LoginFormState = { error?: "invalid" | "locked" | "missing"; email?: string } | undefined
export type ChangePasswordFormState = { error?: "invalid" | "mismatch" | "wrongCurrent" | PasswordProblem } | undefined

async function requestMeta() {
  const h = await headers()
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim()
  return { ipAddress: forwarded || h.get("x-real-ip") || undefined, userAgent: h.get("user-agent") || undefined }
}

function text(form: FormData, key: string): string {
  const value = form.get(key)
  return typeof value === "string" ? value : ""
}

export async function loginAction(locale: string, _prev: LoginFormState, form: FormData): Promise<LoginFormState> {
  const email = text(form, "email").trim()
  const password = text(form, "password")
  if (!email || !password) return { error: "missing", email }

  const meta = await requestMeta()
  const result = await authenticate({ email, password, ipAddress: meta.ipAddress })
  if (!result.ok) return { error: result.reason, email }

  await startSession(result.user.id, meta)
  await recordAuthAudit({ actorUserId: result.user.id, action: AuthAuditAction.LoginSucceeded, targetType: "User", targetId: result.user.id, ipAddress: meta.ipAddress })
  return redirect({ href: result.user.mustChangePassword ? "/change-password" : "/dashboard", locale })
}

export async function logoutAction(locale: string): Promise<void> {
  const meta = await requestMeta()
  const userId = await endSession()
  if (userId) await recordAuthAudit({ actorUserId: userId, action: AuthAuditAction.Logout, targetType: "User", targetId: userId, ipAddress: meta.ipAddress })
  return redirect({ href: "/login", locale })
}

export async function changePasswordAction(locale: string, _prev: ChangePasswordFormState, form: FormData): Promise<ChangePasswordFormState> {
  const session = await getSession()
  if (!session) return redirect({ href: "/login", locale })

  const current = text(form, "currentPassword")
  const next = text(form, "newPassword")
  const confirm = text(form, "confirmPassword")
  if (!current || !next || !confirm) return { error: "invalid" }
  if (next !== confirm) return { error: "mismatch" }

  const user = await findUserById(session.user.id)
  if (!user || !(await verifyPassword(current, user.passwordHash))) return { error: "wrongCurrent" }

  const problem = checkNewPassword(next, { email: user.email, oldPassword: current })
  if (problem) return { error: problem }

  const meta = await requestMeta()
  await markPasswordChanged(user.id, await hashPassword(next))
  await revokeAllSessionsForUser(user.id, session.jti)
  await recordAuthAudit({ actorUserId: user.id, action: AuthAuditAction.PasswordChanged, targetType: "User", targetId: user.id, ipAddress: meta.ipAddress })
  return redirect({ href: "/dashboard", locale })
}
