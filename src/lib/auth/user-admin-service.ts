// User administration: create / deactivate / reset password / force logout /
// assign and revoke roles. Every function takes the acting admin's id and
// writes an audit entry. Authorization (SETTINGS_MANAGE_USERS) is checked by
// the Server Actions that call these, not here.

import { hashPassword } from "@/lib/auth/password-hash"
import { AuthAuditAction, recordAuthAudit } from "@/lib/auth/auth-audit"
import { createUserRoleAssignmentForRole, revokeUserRoleAssignment } from "@/lib/auth/user-role-assignment-service"
import { generateTemporaryPassword, isRoleKey, isValidEmail, normalizeEmail, ROLE_SCOPE_KIND } from "@/lib/auth/user-admin-rules"
import { prisma } from "@/lib/prisma"
import { createUser, findAllUsers, findUserByEmail, findUserById, setTemporaryPassword, setUserActive } from "@/repositories/user-repository"
import { findActiveAssignmentsWithRoleForUser, findAssignmentById } from "@/repositories/user-role-assignment-repository"
import { revokeAllSessionsForUser } from "@/repositories/user-session-repository"
import { findAllBranches } from "@/repositories/branch-repository"
import { findAllCompanies } from "@/repositories/company-repository"

export class UserAdminError extends Error {
  constructor(public code: "invalidInput" | "emailTaken" | "notFound" | "selfAction" | "lastSuperAdmin" | "invalidScope") {
    super(code)
  }
}

export interface UserRow {
  id: string
  fullName: string
  email: string
  active: boolean
  mustChangePassword: boolean
  lastLoginAt: string | null
  roles: { assignmentId: string; roleKey: string; roleName: string; scopeType: string; scopeName: string | null }[]
}

export async function listUserRows(): Promise<UserRow[]> {
  const [users, branches, companies] = await Promise.all([findAllUsers(), findAllBranches(), findAllCompanies()])
  const scopeNames = new Map<string, string>([...branches.map((b) => [b.id, b.name] as const), ...companies.map((c) => [c.id, c.name] as const)])

  return Promise.all(
    users.map(async (user) => {
      const assignments = await findActiveAssignmentsWithRoleForUser(user.id)
      return {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        active: user.active,
        mustChangePassword: user.mustChangePassword,
        lastLoginAt: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
        roles: assignments.map((a) => ({
          assignmentId: a.id,
          roleKey: a.role.key,
          roleName: a.role.name,
          scopeType: a.scopeType,
          scopeName: a.scopeId ? scopeNames.get(a.scopeId) ?? a.scopeId : null,
        })),
      }
    })
  )
}

/** True when `userId` holds an active GLOBAL SUPER_ADMIN assignment and no
 * other active user does — removing it would lock everyone out of this page. */
async function isLastSuperAdmin(userId: string): Promise<boolean> {
  const holders = await prisma.userRoleAssignment.findMany({
    where: { revokedAt: null, role: { key: "SUPER_ADMIN" }, user: { active: true } },
    select: { userId: true },
  })
  const ids = new Set(holders.map((h) => h.userId))
  return ids.has(userId) && ids.size === 1
}

export interface CreateUserInput {
  actorId: string
  fullName: string
  email: string
  roleKey: string
  scopeId?: string | null
}

export async function createUserWithRole(input: CreateUserInput): Promise<{ userId: string; temporaryPassword: string }> {
  const fullName = input.fullName.trim()
  const email = normalizeEmail(input.email)
  if (!fullName || !isValidEmail(email) || !isRoleKey(input.roleKey)) throw new UserAdminError("invalidInput")
  const scopeType = ROLE_SCOPE_KIND[input.roleKey]
  if (scopeType !== "GLOBAL" && !input.scopeId) throw new UserAdminError("invalidScope")
  if (await findUserByEmail(email)) throw new UserAdminError("emailTaken")

  const temporaryPassword = generateTemporaryPassword()
  const user = await createUser({ email, fullName, passwordHash: await hashPassword(temporaryPassword), mustChangePassword: true })
  try {
    await createUserRoleAssignmentForRole({
      userId: user.id,
      roleKey: input.roleKey,
      scopeType,
      scopeId: scopeType === "GLOBAL" ? null : input.scopeId,
      assignedBy: input.actorId,
    })
  } catch (error) {
    // Do not leave a user without any role behind.
    await prisma.user.delete({ where: { id: user.id } })
    throw error
  }
  await recordAuthAudit({ actorUserId: input.actorId, action: AuthAuditAction.UserCreated, targetType: "User", targetId: user.id, metadata: { roleKey: input.roleKey } })
  return { userId: user.id, temporaryPassword }
}

export async function resetUserPassword(actorId: string, userId: string): Promise<string> {
  if (!(await findUserById(userId))) throw new UserAdminError("notFound")
  const temporaryPassword = generateTemporaryPassword()
  await setTemporaryPassword(userId, await hashPassword(temporaryPassword))
  await revokeAllSessionsForUser(userId)
  await recordAuthAudit({ actorUserId: actorId, action: AuthAuditAction.PasswordResetByAdmin, targetType: "User", targetId: userId })
  return temporaryPassword
}

export async function setUserActiveByAdmin(actorId: string, userId: string, active: boolean): Promise<void> {
  if (!(await findUserById(userId))) throw new UserAdminError("notFound")
  if (!active) {
    if (actorId === userId) throw new UserAdminError("selfAction")
    if (await isLastSuperAdmin(userId)) throw new UserAdminError("lastSuperAdmin")
  }
  await setUserActive(userId, active)
  if (!active) await revokeAllSessionsForUser(userId)
  await recordAuthAudit({ actorUserId: actorId, action: active ? AuthAuditAction.UserActivated : AuthAuditAction.UserDeactivated, targetType: "User", targetId: userId })
}

export async function forceLogout(actorId: string, userId: string): Promise<void> {
  if (!(await findUserById(userId))) throw new UserAdminError("notFound")
  await revokeAllSessionsForUser(userId)
  await recordAuthAudit({ actorUserId: actorId, action: AuthAuditAction.SessionsRevokedByAdmin, targetType: "User", targetId: userId })
}

export async function assignRoleByAdmin(actorId: string, userId: string, roleKey: string, scopeId?: string | null): Promise<void> {
  if (!isRoleKey(roleKey) || !(await findUserById(userId))) throw new UserAdminError("invalidInput")
  const scopeType = ROLE_SCOPE_KIND[roleKey]
  if (scopeType !== "GLOBAL" && !scopeId) throw new UserAdminError("invalidScope")
  await createUserRoleAssignmentForRole({ userId, roleKey, scopeType, scopeId: scopeType === "GLOBAL" ? null : scopeId, assignedBy: actorId })
}

export async function revokeRoleByAdmin(actorId: string, assignmentId: string): Promise<void> {
  const assignment = await findAssignmentById(assignmentId)
  if (!assignment || assignment.revokedAt) throw new UserAdminError("notFound")
  const role = await prisma.role.findUnique({ where: { id: assignment.roleId } })
  if (role?.key === "SUPER_ADMIN" && (await isLastSuperAdmin(assignment.userId))) throw new UserAdminError("lastSuperAdmin")
  if (assignment.userId === actorId && role?.key === "SUPER_ADMIN") throw new UserAdminError("selfAction")
  await revokeUserRoleAssignment(assignmentId, actorId)
}
