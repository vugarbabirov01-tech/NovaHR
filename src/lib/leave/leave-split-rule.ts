import { AZ_LABOUR_CODE_LEAVE_RULES } from "@/lib/leave/leave-labour-code-rules"

export interface LeaveSplitRuleResult {
  minPartDays: number
  /** True when, counting this request, no part of the period's annual
   * leave is long enough yet. Never a block — HR always decides. */
  requiresWarning: boolean
}

/**
 * Art. 137.1: annual leave may be split into parts provided one part is at
 * least two calendar weeks (14 days). A request shorter than that is fine
 * only while the same leave period already has a long enough part, or will
 * get one — so the warning shows until such a part exists.
 */
export function evaluateLeaveSplitRule(input: {
  requestedDays: number
  /** Days of the other approved annual-leave requests in the same period. */
  existingPartDays: number[]
}): LeaveSplitRuleResult {
  const minPartDays = AZ_LABOUR_CODE_LEAVE_RULES.MIN_LEAVE_PART_DAYS
  const hasLongPart = [input.requestedDays, ...input.existingPartDays].some((days) => days >= minPartDays)
  return { minPartDays, requiresWarning: !hasLongPart }
}
