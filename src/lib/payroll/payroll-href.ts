import { ALL_VALUE } from "@/types/employee-filters"

/** The payroll page for a month, keeping the chosen group in the URL. */
export function payrollHref(year: number, month: number, group: string): string {
  const base = `/payroll?year=${year}&month=${String(month).padStart(2, "0")}`
  return group === ALL_VALUE ? base : `${base}&group=${encodeURIComponent(group)}`
}
