"use server"

import { requireAccess } from "@/lib/auth/access"

import { revalidatePath } from "next/cache"

import {
  createEmployeeGroup,
  deleteEmployeeGroup,
  findAllEmployeeGroups,
  findEmployeeGroupById,
  setEmployeeGroupActive,
  updateEmployeeGroup,
} from "@/repositories/employee-group-repository"
import { findAllEmployees } from "@/repositories/employee-repository"
import { employeeGroupInputSchema, idSchema } from "@/lib/validation/master-data"
import { isGroupNameTaken } from "@/lib/employee-groups"

export interface EmployeeGroupActionResult {
  success: boolean
  error?: "invalid" | "duplicate-name" | "not-found" | "in-use" | "unknown"
  employeeCount?: number
}

function revalidateGroups() {
  // Best-effort: a revalidation hiccup must not report a saved change as failed.
  try {
    revalidatePath("/[locale]/employee-groups", "page")
  } catch {
    // The write already succeeded.
  }
}

/** Creates a group, or updates the one named by `id`. */
export async function saveEmployeeGroupAction(input: unknown, id?: string): Promise<EmployeeGroupActionResult> {
  await requireAccess({ permission: "ORGANIZATION_EDIT", wholeOrganization: true })
  const parsed = employeeGroupInputSchema.safeParse(input)
  if (!parsed.success || (id !== undefined && !idSchema.safeParse(id).success)) {
    return { success: false, error: "invalid" }
  }
  try {
    if (isGroupNameTaken(parsed.data.name, await findAllEmployeeGroups(), id)) {
      return { success: false, error: "duplicate-name" }
    }
    if (id) await updateEmployeeGroup(id, parsed.data)
    else await createEmployeeGroup(parsed.data)
  } catch {
    return { success: false, error: "unknown" }
  }
  revalidateGroups()
  return { success: true }
}

export async function setEmployeeGroupActiveAction(id: string, active: boolean): Promise<EmployeeGroupActionResult> {
  await requireAccess({ permission: "ORGANIZATION_EDIT", wholeOrganization: true })
  if (!idSchema.safeParse(id).success) return { success: false, error: "not-found" }
  try {
    await setEmployeeGroupActive(id, active)
  } catch {
    return { success: false, error: "unknown" }
  }
  revalidateGroups()
  return { success: true }
}

/** Blocked while any employee, in any status, still belongs to the group. */
export async function deleteEmployeeGroupAction(id: string): Promise<EmployeeGroupActionResult> {
  await requireAccess({ permission: "ORGANIZATION_EDIT", wholeOrganization: true })
  if (!idSchema.safeParse(id).success) return { success: false, error: "not-found" }
  try {
    if (!(await findEmployeeGroupById(id))) return { success: false, error: "not-found" }
    const employeeCount = (await findAllEmployees()).filter((e) => e.employment.groupId === id).length
    if (employeeCount > 0) return { success: false, error: "in-use", employeeCount }
    await deleteEmployeeGroup(id)
  } catch {
    return { success: false, error: "unknown" }
  }
  revalidateGroups()
  return { success: true }
}
