import { companyStart } from "@/lib/experience/work-experience"

/** Service milestones are every fifth year: 5, 10, 15, 20, ... */
export const ANNIVERSARY_STEP_YEARS = 5
export const ANNIVERSARY_WINDOW_DAYS = 60

export interface ServiceMilestone {
  years: number
  /** "YYYY-MM-DD" */
  date: string
  daysUntil: number
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

/**
 * The milestone reached within `withinDays` days of `today` (0 = today), counted
 * from the actual company start, or the hire date when none is recorded. A start
 * known only by its year gives no result: the day of the anniversary is unknown
 * and is not guessed. A 29 February start falls on 1 March in common years.
 */
export function upcomingMilestone(
  employment: { hireDate: string; actualStartDate?: string },
  today: Date,
  withinDays: number = ANNIVERSARY_WINDOW_DAYS
): ServiceMilestone | undefined {
  const start = companyStart(employment)
  if (!start || start.approximate) return undefined
  const [year, month, day] = start.date.split("-").map(Number)
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())

  // Smallest multiple of the step that can still be ahead of today.
  const elapsed = today.getFullYear() - year
  let years = Math.max(1, Math.ceil(elapsed / ANNIVERSARY_STEP_YEARS)) * ANNIVERSARY_STEP_YEARS
  let at = Date.UTC(year + years, month - 1, day)
  if (at < todayUtc) {
    years += ANNIVERSARY_STEP_YEARS
    at = Date.UTC(year + years, month - 1, day)
  }

  const daysUntil = Math.round((at - todayUtc) / MS_PER_DAY)
  if (daysUntil > withinDays) return undefined
  return { years, date: new Date(at).toISOString().slice(0, 10), daysUntil }
}
