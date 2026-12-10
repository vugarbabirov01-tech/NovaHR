// Server-side enforcement: who may open a page or run an action, and which
// employees they may see. Pure arithmetic is in access-scope.ts.

import { redirect } from "@/i18n/navigation"
import type { PermissionKey } from "@/lib/auth/permissions"
import type { AccessRule } from "@/lib/auth/access-scope"
import { getSession, requireSession, type AuthSession } from "@/lib/auth/session"
import {
  computeScope,
  filterEmployeesByScope,
  NO_ACCESS,
  canSeeSalary,
  redactSalary,
  reachesNothing,
  ruleAllows,
  scopeAllowsBranch,
  scopeAllowsEmployee,
  type AccessScope,
} from "@/lib/auth/access-scope"
import { findAllBranches } from "@/repositories/branch-repository"
import { findAllEmployees, findEmployeeById } from "@/repositories/employee-repository"
import { findLeaveRequestById, type LeaveRequest } from "@/repositories/leave-request-repository"
import { DocumentEntityType } from "@/lib/documents/document-entity-types"
import type { EmployeeProfile } from "@/types/employee-profile"

export class AccessDeniedError extends Error {
  constructor(message = "You do not have permission to do this.") {
    super(message)
    this.name = "AccessDeniedError"
  }
}

export interface Access {
  session: AuthSession
  scope: AccessScope
}

/** Resolves a permission to the concrete scope for this session, expanding
 * COMPANY-scoped grants into the ids of that company's branches. */
export async function resolveScope(session: AuthSession, permission: PermissionKey): Promise<AccessScope> {
  const scope = computeScope(session.roles, permission)
  if (!scope.granted || scope.all || scope.companyIds.length === 0) return scope

  const branches = await findAllBranches()
  const fromCompanies = branches.filter((b) => scope.companyIds.includes(b.companyId)).map((b) => b.id)
  return { ...scope, branchIds: [...new Set([...scope.branchIds, ...fromCompanies])] }
}

/** For Server Actions and route handlers: throws AccessDeniedError. */
export async function requireAccess(rule: AccessRule): Promise<Access> {
  const session = await getSession()
  if (!session) throw new AccessDeniedError("Not signed in.")
  if (session.user.mustChangePassword) throw new AccessDeniedError("Change your temporary password first.")
  const scope = await resolveScope(session, rule.permission)
  if (!ruleAllows(scope, rule)) throw new AccessDeniedError()
  return { session, scope }
}

/** For pages: redirects instead of throwing. A user who can still see the
 * employee list lands there; anyone else lands on the no-access page. */
export async function requirePageAccess(locale: string, rule: AccessRule): Promise<Access> {
  const session = await requireSession(locale)
  const scope = await resolveScope(session, rule.permission)
  if (ruleAllows(scope, rule)) return { session, scope }

  const employeesScope = computeScope(session.roles, "EMPLOYEES_VIEW")
  // The employee list itself is the one page that must not bounce to itself.
  const isEmployeeList = rule.permission === "EMPLOYEES_VIEW" && !rule.wholeOrganization
  const target = employeesScope.granted && !isEmployeeList ? "/employees" : "/no-access"
  return redirect({ href: target, locale })
}

/** Same as requireAccess, but for a specific employee: also refuses when the
 * employee belongs to a branch outside the user's scope. Returns the
 * profile so callers do not load it twice. */
export async function requireEmployeeAccess(permission: PermissionKey, employeeId: string): Promise<EmployeeProfile> {
  const { scope } = await requireAccess({ permission })
  const profile = await findEmployeeById(employeeId)
  // Same answer for "does not exist" and "not yours" — do not reveal which.
  if (!profile || !scopeAllowsEmployee(scope, profile)) throw new AccessDeniedError()
  return profile
}

/** Page variant of requireEmployeeAccess: null means "treat as not found". */
export async function loadEmployeeForPage(
  locale: string,
  rule: AccessRule,
  employeeId: string
): Promise<{ profile: EmployeeProfile | null; access: Access }> {
  const access = await requirePageAccess(locale, rule)
  const profile = await findEmployeeById(employeeId)
  if (!profile || !scopeAllowsEmployee(access.scope, profile)) return { profile: null, access }
  return { profile, access }
}

/** A leave request is in scope when its employee's branch is (falling back
 * to the branch stored on the request when the employee record is gone). */
async function leaveRequestInScope(scope: AccessScope, request: LeaveRequest): Promise<boolean> {
  if (scope.all) return scope.granted
  const employee = await findEmployeeById(request.employeeId)
  return employee ? scopeAllowsEmployee(scope, employee) : scopeAllowsBranch(scope, request.branchId)
}

/** For actions that take a leave request id. */
export async function requireLeaveRequestAccess(permission: PermissionKey, leaveRequestId: string): Promise<LeaveRequest> {
  const { scope } = await requireAccess({ permission })
  const request = await findLeaveRequestById(leaveRequestId)
  if (!request || !(await leaveRequestInScope(scope, request))) throw new AccessDeniedError()
  return request
}

/** Leave requests the user may see (LEAVE_VIEW scope). */
export async function scopeLeaveRequests(scope: AccessScope, requests: LeaveRequest[]): Promise<LeaveRequest[]> {
  if (!scope.granted) return []
  if (scope.all) return requests
  const employees = await scopeEmployees("LEAVE_VIEW", await findAllEmployees())
  const allowed = new Set(employees.map((e) => e.id))
  return requests.filter((r) => allowed.has(r.employeeId))
}

/** Documents currently only exist for leave requests; anything else is
 * treated as organisation-wide data. */
export async function requireDocumentAccess(entityType: string, entityId: string, write: boolean): Promise<void> {
  if (entityType === DocumentEntityType.LeaveRequest) {
    await requireLeaveRequestAccess(write ? "LEAVE_CREATE" : "LEAVE_VIEW", entityId)
    return
  }
  await requireAccess({ permission: write ? "EMPLOYEES_EDIT" : "EMPLOYEES_VIEW", wholeOrganization: true })
}

/** Convenience for data loaders that already hold a list. */
export async function scopeEmployees<T extends { employment: { branchId?: string } }>(
  permission: PermissionKey,
  profiles: T[]
): Promise<T[]> {
  const session = await getSession()
  if (!session) return []
  const scope = await resolveScope(session, permission)
  return filterEmployeesByScope(scope, profiles)
}

export { NO_ACCESS }
export type { AccessRule }

/** Blanks salary/bank figures for users who are not allowed to see them. */
export function profileForViewer<T extends Parameters<typeof redactSalary>[0]>(session: AuthSession, profile: T): T {
  return canSeeSalary(session.roles) ? profile : redactSalary(profile)
}

/** For metadata and other places that must not redirect or throw: the
 * employee, or null when missing / outside the user's scope. */
export async function findEmployeeInScope(permission: PermissionKey, employeeId: string): Promise<EmployeeProfile | null> {
  const session = await getSession()
  if (!session) return null
  const scope = await resolveScope(session, permission)
  if (reachesNothing(scope)) return null
  const profile = await findEmployeeById(employeeId)
  return profile && scopeAllowsEmployee(scope, profile) ? profile : null
}
