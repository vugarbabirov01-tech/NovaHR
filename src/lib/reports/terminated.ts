import type { EmployeeProfile } from "@/types/employee-profile"
import type { ReportFilter } from "@/types/reports"

/**
 * Former employees are an archive, not part of the workforce: reports leave
 * them out unless a report asks for them by status.
 */
export function isTerminated(employee: Pick<EmployeeProfile, "employmentStatus">): boolean {
  return employee.employmentStatus === "terminated"
}

export function asksForTerminated(filters: ReportFilter[]): boolean {
  return filters.some(
    (filter) => filter.field === "employmentStatus" && filter.operator === "equals" && filter.value === "terminated"
  )
}

/**
 * Date and reason from the employment history entry written at termination
 * (lib/termination/actions.ts) — the only place both are persisted.
 */
export function terminationDetails(employee: EmployeeProfile): { date: string; reason: string } {
  if (!isTerminated(employee)) return { date: "", reason: "" }
  const event = [...(employee.employment.history ?? [])].reverse().find((entry) => entry.type === "termination")
  return {
    date: event?.date ?? "",
    reason: /^Reason: ([a-z-]+)\./.exec(event?.description ?? "")?.[1] ?? "",
  }
}
