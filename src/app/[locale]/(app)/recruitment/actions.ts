"use server"

import { requireAccess, requireEmployeeAccess } from "@/lib/auth/access"

import {
  addApplicationNote,
  addCandidateToRequisition,
  completeHire,
  createReplacementVacancy,
  createRequisition,
  moveApplication,
  RecruitmentError,
  saveOffer,
  transitionOffer,
  transitionRequisition,
  updateRequisition,
  type AddCandidateResult,
} from "@/lib/recruitment/recruitment-service"
import {
  OFFER_STATUSES,
  REQUISITION_STATUSES,
  type CandidateInput,
  type OfferInput,
  type OfferStatus,
  type RequisitionInput,
  type RequisitionStatus,
} from "@/lib/recruitment/recruitment-rules"

export type RecruitmentResult<T = undefined> =
  | ({ success: true } & (T extends undefined ? object : { data: T }))
  | { success: false; code: string }

async function run<T>(fn: () => Promise<T>): Promise<{ success: true; data: T } | { success: false; code: string }> {
  try {
    return { success: true, data: await fn() }
  } catch (error) {
    if (error instanceof RecruitmentError) return { success: false, code: error.code }
    return { success: false, code: "unknown" }
  }
}

export async function createRequisitionAction(input: RequisitionInput) {
  await requireAccess({ permission: "EMPLOYEES_CREATE", wholeOrganization: true })
  return run(() => createRequisition(input))
}

export async function updateRequisitionAction(id: string, input: RequisitionInput) {
  await requireAccess({ permission: "EMPLOYEES_CREATE", wholeOrganization: true })
  return run(() => updateRequisition(id, input))
}

export async function transitionRequisitionAction(id: string, to: string, note?: string) {
  await requireAccess({ permission: "EMPLOYEES_CREATE", wholeOrganization: true })
  if (!(REQUISITION_STATUSES as readonly string[]).includes(to)) return { success: false as const, code: "invalidTransition" }
  return run(() => transitionRequisition(id, to as RequisitionStatus, note))
}

export async function addCandidateAction(
  requisitionId: string,
  input: CandidateInput,
  options?: { existingCandidateId?: string; confirmNew?: boolean }
): Promise<{ success: true; data: AddCandidateResult } | { success: false; code: string }> {
  await requireAccess({ permission: "EMPLOYEES_CREATE", wholeOrganization: true })
  return run(() => addCandidateToRequisition(requisitionId, input, options))
}

export async function moveApplicationAction(applicationId: string, to: string, rejectionReason?: string) {
  await requireAccess({ permission: "EMPLOYEES_CREATE", wholeOrganization: true })
  return run(() => moveApplication(applicationId, to, rejectionReason))
}

export async function addApplicationNoteAction(
  applicationId: string,
  input: { kind: string; text: string; rating?: number | null }
) {
  await requireAccess({ permission: "EMPLOYEES_CREATE", wholeOrganization: true })
  return run(() => addApplicationNote(applicationId, input))
}

export async function saveOfferAction(applicationId: string, input: OfferInput) {
  await requireAccess({ permission: "EMPLOYEES_CREATE", wholeOrganization: true })
  return run(() => saveOffer(applicationId, input))
}

export async function transitionOfferAction(applicationId: string, to: string) {
  await requireAccess({ permission: "EMPLOYEES_CREATE", wholeOrganization: true })
  if (!(OFFER_STATUSES as readonly string[]).includes(to)) return { success: false as const, code: "invalidTransition" }
  return run(() => transitionOffer(applicationId, to as OfferStatus))
}

/** Called by the hire page right after the employee record was created. */
export async function completeHireAction(applicationId: string, employeeId: string) {
  await requireEmployeeAccess("EMPLOYEES_CREATE", employeeId)
  return run(() => completeHire(applicationId, employeeId))
}

/** Opens a draft replacement vacancy for an employee who has left. */
export async function createReplacementVacancyAction(employeeId: string) {
  await requireEmployeeAccess("EMPLOYEES_CREATE", employeeId)
  return run(() => createReplacementVacancy(employeeId))
}
