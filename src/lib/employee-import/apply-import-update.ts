import type { WizardMasterData } from "@/lib/employee-wizard-mapper"
import type { ImportableField, ImportSettings } from "@/lib/employee-import/types"
import { normalizeReferenceName as normalize } from "@/lib/reference-data/normalize-name"
import type { EmployeeWizardData } from "@/types/employee-wizard"
import type { EmployeeEmployment, EmployeePersonal, EmployeeProfile } from "@/types/employee-profile"

const PERSONAL_FIELDS = [
  "firstName",
  "lastName",
  "fatherName",
  "gender",
  "dateOfBirth",
  "nationality",
  "maritalStatus",
  "nationalId",
  "passportNumber",
  "address",
  "phone",
  "email",
  "emergencyContactName",
  "emergencyContactPhone",
  "emergencyContactRelation",
] as const satisfies readonly (ImportableField & keyof EmployeePersonal)[]

/** File columns that are stored under the same name on the employment record. */
const EMPLOYMENT_FIELDS = [
  "hireDate",
  "probationEndDate",
  "employmentType",
  "contractType",
  "department",
  "position",
  "company",
  "workSchedule",
  "workLocationType",
] as const satisfies readonly (ImportableField & keyof EmployeeEmployment)[]

/**
 * Updates an existing employee from one file row. Starts from the record as it
 * is and writes only what the file actually supplied: a column that is not
 * mapped, an empty cell, or a value the mapper had to replace with a default
 * leaves the current value alone. Everything the file cannot carry (history,
 * leave, documents, assets, notes, audit log, labour-law data, ...) is kept.
 *
 * `incoming` is the row already turned into a profile (ids resolved to names).
 * The employee's id, number, FIN and employment status never change.
 */
export function applyImportUpdate(
  existing: EmployeeProfile,
  incoming: EmployeeProfile,
  mapped: Partial<EmployeeWizardData>,
  providedFields: readonly ImportableField[],
  masterData: WizardMasterData,
  settings: Pick<ImportSettings, "salaryStrategy">
): EmployeeProfile {
  const provided = new Set(providedFields)
  const next = structuredClone(existing)
  const copy = <T extends object, K extends keyof T>(target: T, source: T, key: K) => {
    if (source[key] !== undefined && source[key] !== "") target[key] = source[key]
  }

  for (const field of PERSONAL_FIELDS) {
    // An unrecognised gender or marital status arrives empty and must not fall back to a default.
    const raw = (mapped as Record<string, unknown>)[field]
    if (provided.has(field) && raw !== "") copy(next.personal, incoming.personal, field)
  }
  for (const field of EMPLOYMENT_FIELDS) {
    if (provided.has(field)) copy(next.employment, incoming.employment, field)
  }

  // An unknown manager name resolves to no id: keep the current manager.
  if (provided.has("manager") && incoming.employment.managerId) {
    next.employment.managerId = incoming.employment.managerId
    next.employment.managerName = incoming.employment.managerName
  }

  const location = provided.has("workLocation") ? (mapped.workLocation ?? "").trim() : ""
  if (location && normalize(location) !== normalize(existing.employment.workLocation)) {
    // The linked branch's name is what the app shows, so the link has to follow the new location.
    const branch = masterData.branches.find((b) => normalize(b.name) === normalize(location))
    next.employment.workLocation = branch?.name ?? location
    next.employment.branch = branch?.name ?? ""
    next.employment.branchId = branch?.id
  }

  if (provided.has("group") && incoming.employment.groupId) next.employment.groupId = incoming.employment.groupId

  const salary = incoming.payroll.baseSalary
  const keepSalary = settings.salaryStrategy === "keepExisting" && existing.payroll.baseSalary > 0
  if (!keepSalary && provided.has("salary") && salary > 0) {
    next.payroll.baseSalary = salary
    if (incoming.payroll.salaryEffectiveDate) next.payroll.salaryEffectiveDate = incoming.payroll.salaryEffectiveDate
  }

  return next
}
