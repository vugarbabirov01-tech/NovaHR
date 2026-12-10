// Pure rules for the user-management screen (no database, unit-testable).

import { randomInt } from "node:crypto"

import type { RoleKey } from "@/lib/auth/role-permission-matrix"

export type ScopeKind = "GLOBAL" | "COMPANY" | "BRANCH"

/** The one scope type each role is given in practice. Super Admin and the HR
 * / finance / audit roles work organisation-wide; the managers and the
 * timekeeper are tied to one company or branch. */
export const ROLE_SCOPE_KIND: Record<RoleKey, ScopeKind> = {
  SUPER_ADMIN: "GLOBAL",
  HR_ADMIN: "GLOBAL",
  HR_SPECIALIST: "GLOBAL",
  PAYROLL_SPECIALIST: "GLOBAL",
  AUDITOR: "GLOBAL",
  COMPANY_MANAGER: "COMPANY",
  BRANCH_MANAGER: "BRANCH",
  TABELCI: "BRANCH",
}

export function isRoleKey(value: string): value is RoleKey {
  return value in ROLE_SCOPE_KIND
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(normalizeEmail(email))
}

// No look-alike characters (0/O, 1/l/I) so it can be read out or typed.
const LETTERS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ"
const DIGITS = "23456789"

/** A random 12-character temporary password with letters and digits, so it
 * always satisfies the password policy. Shown to the admin once. */
export function generateTemporaryPassword(): string {
  const chars: string[] = []
  for (let i = 0; i < 9; i++) chars.push(LETTERS[randomInt(LETTERS.length)])
  for (let i = 0; i < 3; i++) chars.push(DIGITS[randomInt(DIGITS.length)])
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join("")
}
