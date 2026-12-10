// Employee Master Record — the structured data model backing the Employee
// module (list, profile, creation wizard). Every other HRMS module (Leave,
// Payroll, Attendance, Performance, Recruitment, Assets, Training, Reports)
// is expected to read from this shape, so fields are grouped by the legal /
// operational concern that owns them rather than by UI convenience.

// Employment Status is the legal/administrative relationship with the
// company — it never changes because of leave. Whether someone is
// currently at their desk, on leave, or on a business trip is a *different*
// axis entirely: WorkStatus (src/lib/employee-work-status.ts), computed live
// from approved LeaveRequest data, never stored here. "on-leave" and
// "business-trip" used to live in this union and get set once in seed data
// — that's exactly the bug this split fixes: a static field can't reflect
// "today" the way a resolver can, so it silently went stale.
export type EmploymentStatus =
  | "active"
  | "probation"
  | "suspended"
  | "terminated"
  | "inactive"

export type EmploymentType =
  | "full-time"
  | "part-time"
  | "seasonal"
  | "temporary"
  | "contract"
  | "internship"

export type ContractType =
  | "permanent"
  | "fixed-term"
  | "project-based"
  | "internship"

export type WorkLocationType = "on-site" | "remote" | "hybrid"

export type Gender = "male" | "female"

export type MaritalStatus = "single" | "married" | "divorced" | "widowed"

export type DisabilityGroup = "I" | "II" | "III"

export type VeteranStatus =
  | "warVeteran"
  | "combatParticipant"
  | "liberatedTerritoriesSpecialist"
  | "stateDecorationHolder"

export type ProfessionalCategory =
  | "civilServant"
  | "judge"
  | "prosecutor"
  | "academicStaff"
  | "teacher"
  | "coachOrPreschoolStaff"
  | "medicalStaff"

export type LanguageProficiency =
  | "basic"
  | "conversational"
  | "fluent"
  | "native"

export type DocumentCategory =
  | "national-id"
  | "contract"
  | "certificate"
  | "diploma"
  | "medical"
  | "military"
  | "other"

export type AssetCategory =
  | "laptop"
  | "phone"
  | "vehicle"
  | "uniform"
  | "access-card"
  | "equipment"

export type AssetStatus = "assigned" | "returned" | "lost" | "damaged"

export type LeaveRequestStatus = "approved" | "pending" | "rejected"

export type EmploymentHistoryEventType =
  | "hire"
  | "promotion"
  | "transfer"
  | "salary-change"
  | "status-change"
  | "contract-renewal"
  | "termination"
  | "rehire"

// ---------------------------------------------------------------------------
// List / card view summary — the slice shown without opening a profile.
// ---------------------------------------------------------------------------

export interface EmployeeListItem {
  id: string
  employeeNumber: string
  finCode: string
  firstName: string
  lastName: string
  dateOfBirth: string
  photoUrl?: string
  email: string
  phone: string
  company: string
  department: string
  position: string
  branch: string
  /** The real Branch master-data record this employee is assigned to, when
   * one has been linked (see src/repositories/branch-repository.ts). Plain
   * string, not a live Prisma relation — same convention as managerId —
   * since Employee has no @relation to Branch in schema.prisma either. */
  branchId?: string
  workLocation: string
  /** EmployeeGroup.id, and its current name when it resolves. */
  groupId?: string
  groupName?: string
  managerId?: string
  managerName?: string
  employmentType: EmploymentType
  employmentStatus: EmploymentStatus
  hireDate: string
  /** Mirrors employment.actualStartDate (information only). */
  actualStartDate?: string
  /** Surfaced at the list level solely for Smart Filters' "Probation Ending
   * Soon" rule — otherwise unused here, same field employment.probationEndDate
   * already carries on the full profile. */
  probationEndDate?: string
  /** Mirrors employment.isTopExecutive — surfaced here so the Organization
   * Chart's Unassigned-managers list/count can read it without loading each
   * employee's full profile. See that field's own doc comment. */
  isTopExecutive?: boolean
  baseSalary: number
  /** Display-only gross salary (see EmployeePayroll.grossSalary). */
  grossSalary?: number
  currency: string
}

// ---------------------------------------------------------------------------
// 2. Employment
// ---------------------------------------------------------------------------

export interface EmploymentHistoryEvent {
  id: string
  date: string
  type: EmploymentHistoryEventType
  title: string
  description: string
}

export interface EmployeeEmployment {
  employeeNumber: string
  hireDate: string
  /** When the person actually started working here, if earlier than the official
   * hire date: "YYYY-MM-DD", or "YYYY" when only the year is known. Information and
   * reports only - never used for leave or pay. */
  actualStartDate?: string
  probationEndDate?: string
  employmentType: EmploymentType
  contractType: ContractType
  department: string
  position: string
  grade: string
  /** Denormalized display name, resolved once at save time from branchId
   * below — same convention as department/position/company. Kept for
   * consistency/audit, never the source of truth for display: a renamed
   * Branch is picked up live by resolving branchId against the current
   * Branch catalog (see toListItem's branchesById param), with this string
   * only as the fallback when branchId doesn't resolve (unlinked employee,
   * or the branch record was deleted). */
  branch: string
  /** The real Branch this employee is assigned to — see
   * EmployeeListItem.branchId's own doc comment for why this is a plain
   * string, not a live relation. */
  branchId?: string
  /** EmployeeGroup.id, a plain string like branchId. */
  groupId?: string
  company: string
  managerId?: string
  managerName?: string
  /** True for the one employee per company designated as its top leader —
   * Organization Chart's "Baş rəhbər" (setTopExecutiveAction,
   * organization/actions.ts). A company can have at most one; setting it on
   * an employee clears it from whoever previously held it in the same
   * company. Lets a legitimately manager-less top executive be excluded
   * from the "employees with no manager assigned" count/list (§5/§11/§12
   * of the Organization Chart spec) instead of showing up as an apparent
   * data-quality gap. Optional/undefined (= false) for every employee
   * created before this field existed. */
  isTopExecutive?: boolean
  workSchedule: string
  workLocationType: WorkLocationType
  workLocation: string
  history: EmploymentHistoryEvent[]
}

// ---------------------------------------------------------------------------
// 3. Personal Information
// ---------------------------------------------------------------------------

export interface EmployeePersonal {
  firstName: string
  lastName: string
  fatherName?: string
  gender: Gender
  dateOfBirth: string
  nationality: string
  maritalStatus: MaritalStatus
  finCode: string
  nationalId: string
  idIssuingAuthority?: string
  idIssueDate?: string
  idExpiryDate?: string
  passportNumber: string
  address: string
  /** Address exactly as printed on the national ID card (ƏMAS/İAMAS
   * "Qeydiyyat ünvanı"). Kept apart from `address`, which is the working
   * contact/actual-residence address and is never overwritten by ƏMAS. */
  registrationAddress?: string
  /** Social insurance number (SSN / Sosial sığorta nömrəsi). */
  socialInsuranceNumber?: string
  phone: string
  email: string
  emergencyContactName: string
  emergencyContactPhone: string
  emergencyContactRelation: string
  photoUrl?: string
}

// ---------------------------------------------------------------------------
// 4. Labour Law — Azerbaijan Labour Code factors. Every field here is a raw,
// structured input; nothing is calculated. Leave/Payroll modules are meant
// to derive entitlements from this data later without schema changes.
// ---------------------------------------------------------------------------

export interface WorkExperienceDuration {
  years: number
  months: number
  days: number
}

/** One previous (pre-company) employment, as reported by ƏMAS. Display and
 * audit data only — the aggregated duration that drives leave is still
 * `previousWorkExperience`. */
export interface PreviousEmployment {
  id: string
  /** Employer name. */
  organization: string
  /** Employer tax ID (VÖEN). */
  taxId?: string
  position?: string
  /** ISO date (YYYY-MM-DD). */
  startDate: string
  /** ISO date (YYYY-MM-DD). */
  endDate: string
  /** True when ƏMAS counted this period toward previousWorkExperience. */
  counted: boolean
  /** An earlier contract with this company (not a different employer). */
  ownCompany?: boolean
  /** Why a period was not counted, when `counted` is false. */
  note?: string
}

/** HR's review of experience recorded in the employee's work book (əmək kitabçası). */
export type WorkBookStatus = "pending" | "confirmed" | "rejected"

export interface WorkBookPeriod {
  id: string
  organization: string
  position?: string
  /** ISO date (YYYY-MM-DD). */
  startDate: string
  /** ISO date (YYYY-MM-DD), inclusive. */
  endDate: string
}

export interface WorkBookExperience {
  status: WorkBookStatus
  /** Total previous experience as stated by HR; used only when no periods are entered. */
  declaredTotal?: WorkExperienceDuration
  /** ISO date the declared total was true on (the HR list's date, or the review date). */
  declaredAsOf?: string
  periods: WorkBookPeriod[]
  note?: string
  reviewedBy?: string
  reviewedAt?: string
}

export interface EmployeeChild {
  id: string
  fullName: string
  dateOfBirth: string
  hasDisability: boolean
  disabilityCertificateExpiryDate?: string
}

// ---------------------------------------------------------------------------
// Labour Law — Azerbaijan Labour Code factors. Every field here is a raw,
// structured input; nothing is calculated. Leave/Payroll modules are meant
// to derive entitlements from this data later without schema changes.
//
// "Minor" and "retirement age" are deliberately absent from this interface —
// both are derived legal statuses computed from Personal step's dateOfBirth
// (and gender, for retirement age), never stored, so they can never drift
// out of sync with the employee's actual age or a legislative change. See
// calculateAgeFromDateOfBirth / isMinorFromDateOfBirth /
// isRetirementAgeFromDateOfBirth in @/lib/employees.
// ---------------------------------------------------------------------------

export interface EmployeeLabourLaw {
  // Family
  isPregnant: boolean
  isSingleParent: boolean
  isAdoptiveParent: boolean
  children: EmployeeChild[]

  // Disability
  hasDisability: boolean
  disabilityGroup?: DisabilityGroup
  disabilityCause?: string
  disabilityCertificateExpiryDate?: string

  // Veteran / special service status (Labour Code Art. 118/120 categories)
  veteranStatus?: VeteranStatus
  stateDecorationName?: string
  /** Member of a martyr's family (ƏMAS "Şəhid ailə üzvü"). */
  isMartyrFamilyMember?: boolean

  // Professional category — several sectors carry statutory leave baselines
  // that differ from the general Labour Code minimum (judges, prosecutors,
  // civil servants, academic and medical staff)
  professionalCategory?: ProfessionalCategory

  // Working conditions affecting leave / working-time rules
  hazardousWork: boolean
  undergroundWork: boolean
  nightShiftWork: boolean
  isShiftWork: boolean
  workingConditionsNotes?: string

  // Experience (drives length-of-service additional leave, Art. 116). Only
  // the pre-employment portion is stored — company service duration and the
  // combined total are always derived from employment.hireDate +
  // previousWorkExperience, never persisted. See calculateServiceDuration /
  // addDurations in @/lib/employees.
  /** The figure leave is calculated from. Derived (see
   * @/lib/experience/work-experience): ƏMAS experience, raised by work-book
   * experience only once HR has confirmed it. Never typed in by hand. */
  previousWorkExperience: WorkExperienceDuration
  /** Official pre-contract experience from ƏMAS. Written only by the ƏMAS import. */
  officialPreviousExperience?: WorkExperienceDuration
  /** Work-book experience and HR's decision on it. */
  workBook?: WorkBookExperience
  /** Itemised previous employers behind previousWorkExperience (ƏMAS). */
  previousEmployments?: PreviousEmployment[]

  // Additional leave entitlement sources, stored ahead of the future Leave
  // module so nothing needs to be re-collected when automation ships
  hasCollectiveAgreementLeave: boolean
  collectiveAgreementLeaveDays?: number
  companyAdditionalLeaveDays: number
  manualLeaveAdjustmentDays?: number
  /** Base annual leave set by the employment record (ƏMAS), e.g. 30 for office
   * roles. Replaces the 21-day statutory base when higher; unset = statutory. */
  annualBaseLeaveDays?: number

  notes?: string
}

// ---------------------------------------------------------------------------
// 5. Leave Information — placeholders only; to be computed from Labour Law
// data by the future Leave module.
// ---------------------------------------------------------------------------

export interface LeaveHistoryEntry {
  id: string
  type: string
  startDate: string
  endDate: string
  days: number
  status: LeaveRequestStatus
}

export interface EmployeeLeave {
  annualLeaveEntitlement: number
  additionalLeaveEntitlement: number
  usedLeaveDays: number
  remainingLeaveDays: number
  history: LeaveHistoryEntry[]
}

// ---------------------------------------------------------------------------
// 6. Payroll
// ---------------------------------------------------------------------------

export interface PayrollAllowance {
  id: string
  label: string
  amount: number
}

export interface EmployeePayroll {
  bankName: string
  bankAccountNumber: string
  baseSalary: number
  /** Gross salary per ƏMAS, display/report only. baseSalary holds the net
   * amount; payroll calculations never read this field. */
  grossSalary?: number
  currency: string
  bonus: number
  allowances: PayrollAllowance[]
  compensationNotes?: string
  /** ISO date (YYYY-MM-DD) this baseSalary took effect — undefined for records with no known start date (e.g. pre-dating this field). No history/ledger: this is always the current value's own start date, same flat-field shape as the rest of payroll. */
  salaryEffectiveDate?: string
}

// ---------------------------------------------------------------------------
// 7. Documents
// ---------------------------------------------------------------------------

export interface EmployeeDocument {
  id: string
  category: DocumentCategory
  name: string
  uploadedAt: string
  fileSize: string
}

// ---------------------------------------------------------------------------
// 8. Education
// ---------------------------------------------------------------------------

export interface EducationEntry {
  id: string
  institution: string
  degree?: string
  fieldOfStudy?: string
  startYear: number
  endYear?: number
}

export interface CertificateEntry {
  id: string
  name: string
  issuer: string
  issueDate: string
  expiryDate?: string
}

export interface LanguageSkill {
  id: string
  language: string
  proficiency: LanguageProficiency
}

export interface EmployeeEducation {
  schools: EducationEntry[]
  universities: EducationEntry[]
  certificates: CertificateEntry[]
  languages: LanguageSkill[]
  skills: string[]
}

// ---------------------------------------------------------------------------
// 9. Assets
// ---------------------------------------------------------------------------

export interface EmployeeAsset {
  id: string
  category: AssetCategory
  name: string
  assetTag: string
  assignedDate: string
  returnedDate?: string
  status: AssetStatus
}

// ---------------------------------------------------------------------------
// 10. Notes
// ---------------------------------------------------------------------------

export interface EmployeeNote {
  id: string
  author: string
  date: string
  content: string
}

// ---------------------------------------------------------------------------
// 11. Audit Log
// ---------------------------------------------------------------------------

export interface AuditLogEntry {
  id: string
  timestamp: string
  actor: string
  action: string
  field?: string
  oldValue?: string
  newValue?: string
}

// ---------------------------------------------------------------------------
// Overview tab
// ---------------------------------------------------------------------------

export interface EmployeeQuickStats {
  tenureYears: number
  directReports: number
  completedTrainings: number
  openTasks: number
}

// ---------------------------------------------------------------------------
// The full master record
// ---------------------------------------------------------------------------

export interface EmployeeProfile {
  id: string
  employmentStatus: EmploymentStatus
  /**
   * Reference only — every termination detail (date, reason, checklist,
   * snapshots) lives in the Offboarding module's own OffboardingRecord
   * (src/types/offboarding.ts), keyed by this id. Employee never stores
   * termination data itself.
   */
  terminationRecordId?: string
  employment: EmployeeEmployment
  personal: EmployeePersonal
  labourLaw: EmployeeLabourLaw
  leave: EmployeeLeave
  payroll: EmployeePayroll
  documents: EmployeeDocument[]
  education: EmployeeEducation
  assets: EmployeeAsset[]
  notes: EmployeeNote[]
  auditLog: AuditLogEntry[]
  quickStats: EmployeeQuickStats
}

/**
 * `branchesById` is an optional live Branch-catalog lookup (id -> name) —
 * when the profile's employment.branchId resolves against it, `workLocation`
 * below is the branch's CURRENT name rather than whatever was denormalized
 * at save time, so renaming a Branch in Administration is reflected on every
 * employee card/filter immediately, without rewriting any employee row. No
 * match (no branchId, or the branch was deleted) falls back to the raw
 * employment.workLocation text — never an empty field. Every call site maps
 * a whole employee list at once, so it's worth fetching branches ONCE per
 * page and reusing the same map across every toListItem call, not refetching
 * per employee. */
export function toListItem(
  profile: EmployeeProfile,
  branchesById?: Map<string, { name: string }>,
  groupsById?: Map<string, { name: string }>
): EmployeeListItem {
  const resolvedBranchName = profile.employment.branchId
    ? branchesById?.get(profile.employment.branchId)?.name
    : undefined

  return {
    id: profile.id,
    employeeNumber: profile.employment.employeeNumber,
    finCode: profile.personal.finCode,
    firstName: profile.personal.firstName,
    lastName: profile.personal.lastName,
    dateOfBirth: profile.personal.dateOfBirth,
    photoUrl: profile.personal.photoUrl,
    email: profile.personal.email,
    phone: profile.personal.phone,
    company: profile.employment.company,
    department: profile.employment.department,
    position: profile.employment.position,
    branch: profile.employment.branch,
    branchId: profile.employment.branchId,
    groupId: profile.employment.groupId,
    groupName: profile.employment.groupId ? groupsById?.get(profile.employment.groupId)?.name : undefined,
    workLocation: resolvedBranchName ?? profile.employment.workLocation,
    managerId: profile.employment.managerId,
    managerName: profile.employment.managerName,
    probationEndDate: profile.employment.probationEndDate,
    isTopExecutive: profile.employment.isTopExecutive,
    employmentType: profile.employment.employmentType,
    employmentStatus: profile.employmentStatus,
    hireDate: profile.employment.hireDate,
    actualStartDate: profile.employment.actualStartDate,
    baseSalary: profile.payroll.baseSalary,
    grossSalary: profile.payroll.grossSalary,
    currency: profile.payroll.currency,
  }
}
