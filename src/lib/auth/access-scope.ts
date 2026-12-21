// Pure permission + scope arithmetic (no Next.js, no database), so it can be
// unit-tested directly. The server wrappers that read the session live in
// access.ts.

import type { PermissionKey } from "@/lib/auth/permissions"
import { ROLE_PERMISSIONS, type RoleKey } from "@/lib/auth/role-permission-matrix"

export interface RoleGrant {
  key: string
  scopeType: string
  scopeId: string | null
}

/**
 * What a user may reach for one permission.
 *  - granted=false: the permission is not held at all.
 *  - all=true: every record (GLOBAL scope).
 *  - otherwise only records of `branchIds` (BRANCH scope, and COMPANY scope
 *    after the company has been expanded into its branches by access.ts).
 */
export interface AccessScope {
  granted: boolean
  all: boolean
  branchIds: string[]
  /** COMPANY-scoped grants, to be expanded into branch ids by the caller. */
  companyIds: string[]
}

export const NO_ACCESS: AccessScope = { granted: false, all: false, branchIds: [], companyIds: [] }

function roleHasPermission(roleKey: string, permission: PermissionKey): boolean {
  const permissions = ROLE_PERMISSIONS[roleKey as RoleKey]
  return permissions ? permissions.includes(permission) : false
}

export function computeScope(roles: RoleGrant[], permission: PermissionKey): AccessScope {
  let granted = false
  let all = false
  const branchIds = new Set<string>()
  const companyIds = new Set<string>()

  for (const role of roles) {
    if (!roleHasPermission(role.key, permission)) continue
    granted = true
    if (role.scopeType === "GLOBAL") all = true
    else if (role.scopeType === "BRANCH" && role.scopeId) branchIds.add(role.scopeId)
    else if (role.scopeType === "COMPANY" && role.scopeId) companyIds.add(role.scopeId)
  }

  return { granted, all, branchIds: [...branchIds], companyIds: [...companyIds] }
}

/** True when a scope that is not "all" has no branch left to look at (e.g. a
 * BRANCH_MANAGER row without a scopeId): the permission is held but reaches
 * nothing. */
export function reachesNothing(scope: AccessScope): boolean {
  return !scope.granted || (!scope.all && scope.branchIds.length === 0)
}

export function scopeAllowsBranch(scope: AccessScope, branchId: string | null | undefined): boolean {
  if (!scope.granted) return false
  if (scope.all) return true
  return !!branchId && scope.branchIds.includes(branchId)
}

interface HasBranch {
  employment: { branchId?: string }
}

export function scopeAllowsEmployee(scope: AccessScope, profile: HasBranch): boolean {
  return scopeAllowsBranch(scope, profile.employment.branchId)
}

export function filterEmployeesByScope<T extends HasBranch>(scope: AccessScope, profiles: T[]): T[] {
  if (!scope.granted) return []
  if (scope.all) return profiles
  return profiles.filter((profile) => scopeAllowsEmployee(scope, profile))
}

// ---------------------------------------------------------------------------
// Page rules (single source of truth for page guards AND sidebar visibility)
// ---------------------------------------------------------------------------

export interface AccessRule {
  permission: PermissionKey
  /** Require organisation-wide (GLOBAL) reach. Used for every screen whose
   * data is not yet filtered per branch (dashboard, reports, payroll, ...):
   * a branch-scoped user is refused rather than shown everything. */
  wholeOrganization?: boolean
}

export function ruleAllows(scope: AccessScope, rule: AccessRule): boolean {
  if (reachesNothing(scope)) return false
  if (rule.wholeOrganization && !scope.all) return false
  return true
}

export const ROUTE_RULES: Record<string, AccessRule> = {
  "/dashboard": { permission: "EMPLOYEES_VIEW", wholeOrganization: true },
  "/employees": { permission: "EMPLOYEES_VIEW" },
  "/organization": { permission: "ORGANIZATION_VIEW", wholeOrganization: true },
  "/companies": { permission: "ORGANIZATION_VIEW", wholeOrganization: true },
  "/employee-groups": { permission: "ORGANIZATION_VIEW", wholeOrganization: true },
  "/branches": { permission: "ORGANIZATION_VIEW", wholeOrganization: true },
  "/departments": { permission: "ORGANIZATION_VIEW", wholeOrganization: true },
  "/positions": { permission: "ORGANIZATION_VIEW", wholeOrganization: true },
  "/grades": { permission: "ORGANIZATION_VIEW", wholeOrganization: true },
  "/work-schedules": { permission: "ORGANIZATION_VIEW", wholeOrganization: true },
  "/employment-types": { permission: "ORGANIZATION_VIEW", wholeOrganization: true },
  "/recruitment": { permission: "EMPLOYEES_CREATE", wholeOrganization: true },
  "/leave": { permission: "LEAVE_VIEW" },
  "/attendance": { permission: "ATTENDANCE_VIEW" },
  "/payroll": { permission: "PAYROLL_VIEW_PERIODS", wholeOrganization: true },
  "/salary-calculator": { permission: "PAYROLL_VIEW_AMOUNTS", wholeOrganization: true },
  "/performance": { permission: "EMPLOYEES_VIEW", wholeOrganization: true },
  "/assets": { permission: "EMPLOYEES_VIEW", wholeOrganization: true },
  "/reports": { permission: "REPORTS_VIEW", wholeOrganization: true },
  "/settings": { permission: "SETTINGS_MANAGE_USERS", wholeOrganization: true },
}

/** Hrefs the sidebar may show to these roles (scope here is not expanded
 * from company to branches — "reaches nothing" only matters for BRANCH
 * rows without an id, which the assignment service already forbids). */
export function allowedRouteHrefs(roles: RoleGrant[]): string[] {
  return Object.entries(ROUTE_RULES)
    .filter(([, rule]) => {
      const scope = computeScope(roles, rule.permission)
      return scope.granted && (!rule.wholeOrganization || scope.all)
    })
    .map(([href]) => href)
}

// ---------------------------------------------------------------------------
// Salary visibility
// ---------------------------------------------------------------------------

/** Salary figures are visible to PAYROLL_VIEW_AMOUNTS holders and to the HR
 * operators who create/edit employee records (they enter salaries as part
 * of that job). Read-only roles — tabelçi, managers, auditors — never see
 * them. */
export function canSeeSalary(roles: RoleGrant[]): boolean {
  return (["PAYROLL_VIEW_AMOUNTS", "EMPLOYEES_EDIT", "EMPLOYEES_CREATE"] as PermissionKey[]).some(
    (permission) => computeScope(roles, permission).granted
  )
}

interface HasPayroll {
  payroll: {
    bankName: string
    bankAccountNumber: string
    baseSalary: number
    grossSalary?: number
    bonus: number
    allowances: unknown[]
    compensationNotes?: string
    salaryEffectiveDate?: string
  }
  employment: { history?: { type: string }[] }
}

/** A copy of the profile with every salary/bank figure blanked. */
export function redactSalary<T extends HasPayroll>(profile: T): T {
  return {
    ...profile,
    payroll: {
      ...profile.payroll,
      bankName: "",
      bankAccountNumber: "",
      baseSalary: 0,
      grossSalary: undefined,
      bonus: 0,
      allowances: [],
      compensationNotes: undefined,
      salaryEffectiveDate: undefined,
    },
    employment: {
      ...profile.employment,
      history: profile.employment.history?.filter((event) => event.type !== "salary-change"),
    },
  }
}
