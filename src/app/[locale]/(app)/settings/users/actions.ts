"use server"

import { revalidatePath } from "next/cache"

import { requireAccess } from "@/lib/auth/access"
import {
  assignRoleByAdmin,
  createUserWithRole,
  forceLogout,
  resetUserPassword,
  revokeRoleByAdmin,
  setUserActiveByAdmin,
  UserAdminError,
} from "@/lib/auth/user-admin-service"
import { InvalidScopeError, RoleScopeViolationError, UnknownRoleError } from "@/lib/auth/user-role-assignment-service"

export interface UserAdminResult {
  success: boolean
  /** Stable error code the UI translates; never a raw message. */
  error?: string
  /** Shown to the admin exactly once, never stored. */
  temporaryPassword?: string
}

const ADMIN = { permission: "SETTINGS_MANAGE_USERS", wholeOrganization: true } as const

function toError(error: unknown): UserAdminResult {
  if (error instanceof UserAdminError) return { success: false, error: error.code }
  if (error instanceof InvalidScopeError || error instanceof RoleScopeViolationError || error instanceof UnknownRoleError) {
    return { success: false, error: "invalidScope" }
  }
  console.error("[user-admin]", error)
  return { success: false, error: "unknown" }
}

export async function createUserAction(input: {
  fullName: string
  email: string
  roleKey: string
  scopeId?: string | null
}): Promise<UserAdminResult> {
  const { session } = await requireAccess(ADMIN)
  try {
    const { temporaryPassword } = await createUserWithRole({ actorId: session.user.id, ...input })
    revalidatePath("/[locale]/settings/users", "page")
    return { success: true, temporaryPassword }
  } catch (error) {
    return toError(error)
  }
}

export async function resetPasswordAction(userId: string): Promise<UserAdminResult> {
  const { session } = await requireAccess(ADMIN)
  try {
    const temporaryPassword = await resetUserPassword(session.user.id, userId)
    revalidatePath("/[locale]/settings/users", "page")
    return { success: true, temporaryPassword }
  } catch (error) {
    return toError(error)
  }
}

export async function setUserActiveAction(userId: string, active: boolean): Promise<UserAdminResult> {
  const { session } = await requireAccess(ADMIN)
  try {
    await setUserActiveByAdmin(session.user.id, userId, active)
    revalidatePath("/[locale]/settings/users", "page")
    return { success: true }
  } catch (error) {
    return toError(error)
  }
}

export async function forceLogoutAction(userId: string): Promise<UserAdminResult> {
  const { session } = await requireAccess(ADMIN)
  try {
    await forceLogout(session.user.id, userId)
    return { success: true }
  } catch (error) {
    return toError(error)
  }
}

export async function assignRoleAction(userId: string, roleKey: string, scopeId?: string | null): Promise<UserAdminResult> {
  const { session } = await requireAccess(ADMIN)
  try {
    await assignRoleByAdmin(session.user.id, userId, roleKey, scopeId)
    revalidatePath("/[locale]/settings/users", "page")
    return { success: true }
  } catch (error) {
    return toError(error)
  }
}

export async function revokeRoleAction(assignmentId: string): Promise<UserAdminResult> {
  const { session } = await requireAccess(ADMIN)
  try {
    await revokeRoleByAdmin(session.user.id, assignmentId)
    revalidatePath("/[locale]/settings/users", "page")
    return { success: true }
  } catch (error) {
    return toError(error)
  }
}
