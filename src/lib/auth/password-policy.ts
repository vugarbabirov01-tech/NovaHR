export const MIN_PASSWORD_LENGTH = 10

export type PasswordProblem = "tooShort" | "needsLetterAndDigit" | "sameAsOld" | "containsEmail"

/** Deliberately simple and explainable to staff: length first, plus at least
 * one letter and one digit. Returns null when the password is acceptable. */
export function checkNewPassword(newPassword: string, context: { email: string; oldPassword?: string }): PasswordProblem | null {
  if (newPassword.length < MIN_PASSWORD_LENGTH) return "tooShort"
  if (!/\p{L}/u.test(newPassword) || !/\d/.test(newPassword)) return "needsLetterAndDigit"
  if (context.oldPassword !== undefined && newPassword === context.oldPassword) return "sameAsOld"
  const local = context.email.split("@")[0]?.toLowerCase()
  if (local && local.length >= 4 && newPassword.toLowerCase().includes(local)) return "containsEmail"
  return null
}
