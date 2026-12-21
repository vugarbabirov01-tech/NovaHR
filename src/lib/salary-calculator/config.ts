/**
 * Salary calculator settings: every amount, coefficient and condition the
 * recommendation is built from. Nothing here is hardcoded in the calculation;
 * the defaults below reproduce the company's Excel calculator
 * ("BAX 15.05.2026") and can be changed later without code changes.
 *
 * The calculator only recommends. It never writes a salary anywhere.
 */

/** One band of a coefficient table: [min, max] inclusive, a value per coefficient department. */
export interface CoefficientBand {
  min: number
  max: number
  values: Record<string, number>
}

export interface CategoryRule {
  name: string
  /** Starting amount. Null when the category has no fixed base. */
  base: number | null
  /** Upper limit of the category. Only enforced when `capAtMaximum` is on. */
  max: number | null
  /** Take the employee's real salary as the base (the Excel "Digər"). */
  baseFromRealSalary?: boolean
  /** With 0 whole years of service the "new employee" base applies instead. */
  newEmployeeBase?: boolean
  staj: { enabled: boolean; bands: CoefficientBand[] }
  headcount: {
    enabled: boolean
    /** Applies only from this many whole years of service (Briqadir: more than 2 years). */
    minTenureYears?: number
    bands: CoefficientBand[]
  }
}

export interface DepartmentRule {
  /** Matches when the position contains this text (case-insensitive). */
  positionContains?: string
  /** Matches this Nova department exactly. */
  novaDepartment?: string
  coefficientDepartment: string
}

export interface SalaryCalculatorConfig {
  /** Column order of the coefficient tables. */
  departments: string[]
  /** Coefficient department when no rule matches. */
  defaultDepartment: string
  /** Checked in order; the first match wins. */
  departmentRules: DepartmentRule[]
  categories: CategoryRule[]
  /** Base for a "new employee" (0 whole years of service). */
  newEmployeeBase: number
  /** Driving licence class → base. A licence replaces the category base. */
  licenceBases: Record<string, number>
  /** Distinction mark → coefficient. */
  distinctions: Record<string, number>
  /** Limit the recommendation to the category maximum. The Excel does not. */
  capAtMaximum: boolean
  /** Where whole years of service are counted from. */
  tenureFrom: "hireDate" | "actualStart"
  /** Normalised Nova position name → category (see `positionKey`). */
  positionCategories: Record<string, string>
}

export const COEFFICIENT_DEPARTMENTS = [
  "Mətbuat xidməti və marketinq",
  "Xəzinədarlıq",
  "Maliyyə Departamenti",
  "Hüquq Departamenti",
  "HR Departamenti",
  "İT departamenti",
  "Nəqliyyat Departamenti",
  "Əsas Əməliyyatlar",
  "Layihələr",
] as const

const NEQLIYYAT = "Nəqliyyat Departamenti"
const ESAS = "Əsas Əməliyyatlar"

/** A table that is the same everywhere except the Nəqliyyat and Əsas Əməliyyatlar columns. */
function bands(rows: [min: number, max: number, other: number, neqliyyat: number, esas: number][]): CoefficientBand[] {
  return rows.map(([min, max, other, neqliyyat, esas]) => ({
    min,
    max,
    values: Object.fromEntries(
      COEFFICIENT_DEPARTMENTS.map((d) => [d, d === NEQLIYYAT ? neqliyyat : d === ESAS ? esas : other])
    ),
  }))
}

const STAJ_ROWS = [0, 2, 5, 7, 11, 15] as const
const STAJ_MAX = [1, 4, 6, 10, 15, 30] as const
const STAJ_OTHER = [1, 1.05, 1.1, 1.2, 1.25, 1.35]
const STAJ_NEQLIYYAT = [1, 1.02, 1.05, 1.1, 1.2, 1.3]

function stajBands(esas: number[]): CoefficientBand[] {
  return bands(STAJ_ROWS.map((min, i) => [min, STAJ_MAX[i], STAJ_OTHER[i], STAJ_NEQLIYYAT[i], esas[i]]))
}

// The Əsas Əməliyyatlar column of each staj table in the Excel.
const ESAS_LEADER = [1, 1.05, 1.05, 1.1, 1.2, 1.3]
const ESAS_LOW = [1, 1.02, 1.05, 1.1, 1.2, 1.3]
const ESAS_BRIQADIR = [1, 1.05, 1.1, 1.15, 1.2, 1.3]
const ESAS_WORKER = [1, 1.05, 1.1, 1.2, 1.3, 1.5]

/** Headcount tables: only Nəqliyyat and Əsas Əməliyyatlar raise the salary. */
function headcountBands(rows: [min: number, max: number, value: number][]): CoefficientBand[] {
  return bands(rows.map(([min, max, value]) => [min, max, 1, value, value]))
}

const HEADCOUNT_LR = headcountBands([[1, 50, 1.1], [51, 100, 1.2], [101, 150, 1.3], [151, 200, 1.4], [201, 250, 1.5], [250, 999, 1.6]])
const HEADCOUNT_MENECER = headcountBands([[1, 25, 1.1], [26, 50, 1.2], [51, 75, 1.3], [76, 80, 1.4], [81, 999, 1.5]])
const HEADCOUNT_SAHE = headcountBands([[1, 10, 1.1], [11, 20, 1.2], [21, 30, 1.3], [31, 40, 1.4], [41, 999, 1.5]])
const HEADCOUNT_BRIQADIR = headcountBands([[1, 10, 1.1], [11, 20, 1.15], [21, 30, 1.2], [31, 40, 1.3], [41, 999, 1.4]])

const off = (b: CoefficientBand[] = []) => ({ enabled: false, bands: b })

export const DEFAULT_CATEGORIES: CategoryRule[] = [
  { name: "Rəhbərlik", base: null, max: 15000, staj: off(), headcount: off() },
  { name: "Layihə rəhbəri", base: 1500, max: 3500, staj: { enabled: true, bands: stajBands(ESAS_LEADER) }, headcount: { enabled: true, bands: HEADCOUNT_LR } },
  { name: "Menecer", base: 1000, max: 1700, staj: { enabled: true, bands: stajBands(ESAS_LEADER) }, headcount: { enabled: true, bands: HEADCOUNT_MENECER } },
  { name: "Menecer/Gözətçi", base: 1000, max: 1700, staj: { enabled: true, bands: stajBands(ESAS_LEADER) }, headcount: { enabled: true, bands: HEADCOUNT_MENECER } },
  { name: "Sahə nəzarətçisi", base: 900, max: 1500, staj: { enabled: true, bands: stajBands(ESAS_LOW) }, headcount: { enabled: true, bands: HEADCOUNT_SAHE } },
  { name: "Ofis", base: 850, max: 3000, staj: { enabled: true, bands: stajBands(ESAS_LOW) }, headcount: off() },
  { name: "Briqadir", base: 800, max: 1300, staj: { enabled: true, bands: stajBands(ESAS_BRIQADIR) }, headcount: { enabled: true, minTenureYears: 3, bands: HEADCOUNT_BRIQADIR } },
  { name: "Briqadir/Gözətçi", base: 800, max: 1300, staj: { enabled: true, bands: stajBands(ESAS_BRIQADIR) }, headcount: { enabled: true, minTenureYears: 3, bands: HEADCOUNT_BRIQADIR } },
  { name: "Tabelçi-Anbardar", base: 850, max: 1300, staj: { enabled: true, bands: stajBands(ESAS_BRIQADIR) }, headcount: off() },
  { name: "Usta", base: 800, max: 1100, staj: { enabled: true, bands: stajBands(ESAS_LOW) }, headcount: off() },
  { name: "Sürücü", base: 700, max: 1100, staj: { enabled: true, bands: stajBands(ESAS_LOW) }, headcount: off() },
  { name: "İşçi", base: 700, max: 1100, newEmployeeBase: true, staj: { enabled: true, bands: stajBands(ESAS_WORKER) }, headcount: off() },
  { name: "Gözətçi", base: 650, max: 1100, newEmployeeBase: true, staj: { enabled: true, bands: stajBands(ESAS_WORKER) }, headcount: off() },
  { name: "Digər", base: null, max: null, baseFromRealSalary: true, staj: { enabled: true, bands: stajBands(ESAS_LOW) }, headcount: off() },
]

/** Lower-cased, single-spaced, with "ı"/"i" and dashes folded, so spelling variants meet. */
export function positionKey(position: string | undefined): string {
  return String(position ?? "")
    .normalize("NFC")
    .toLocaleLowerCase("az")
    .replace(/ı/g, "i")
    .replace(/[-–—]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

/**
 * Draft: the category most Excel rows of each Nova position carry. To be
 * confirmed by HR before use.
 */
const POSITION_CATEGORY_DRAFT: [string, string][] = [
  ["Layihə rəhbəri", "Layihə rəhbəri"],
  ["Menecer", "Menecer"],
  ["Ofis meneceri", "Menecer"],
  ["Çamaşırxana üzrə menecer", "Menecer"],
  ["Anbarlar üzrə nəzarətçi", "Menecer"],
  ["Sətəm üzrə mühəndis", "Menecer"],
  ["Sahə nəzarətçisi", "Sahə nəzarətçisi"],
  ["Texnika üzrə sahə nəzarətçisi", "Sahə nəzarətçisi"],
  ["Briqadir", "Briqadir"],
  ["Briqardir", "Briqadir"],
  ["Briqadir (maşinistlər üzrə)", "Briqadir"],
  ["Briqadir (təmir-bərpa işləri üzrə)", "Briqadir"],
  ["Maşinistlər üzrə briqadir", "Briqadir"],
  ["Briqadir alpinist", "Briqadir"],
  ["Alpinist", "Briqadir"],
  ["Güllərə qulluq üzrə nəzarətçi", "Briqadir"],
  ["Texnikalar üzrə nəzarətçi", "Briqadir"],
  ["Ümumi ərazilər üzrə nəzarətçi", "Briqadir"],
  ["Sahə nəzarətçisi (Fəvvarələr üzrə)", "Briqadir"],
  ["Baş gözətçi", "Gözətçi"],
  ["Gözətçi", "Gözətçi"],
  ["Tabelçi-anbardar", "Tabelçi-Anbardar"],
  ["Tabelçi", "Tabelçi-Anbardar"],
  ["Anbardar", "Tabelçi-Anbardar"],
  ["Təmir bərpa işləri üzrə usta", "Usta"],
  ["Təmir-bərpa işləri üzrə usta", "Usta"],
  ["Santexnik", "Usta"],
  ["Mexanik", "Usta"],
  ["Elektrik", "Usta"],
  ["Qaynaqçı", "Usta"],
  ["Qaynaq ustası", "Usta"],
  ["Taxta ustası", "Usta"],
  ["Daş ustası", "Usta"],
  ["Rəngsaz", "Usta"],
  ["Mühəndis", "Usta"],
  ["Mühəndis - Energetik", "Usta"],
  ["Texnik", "Usta"],
  ["Aqronom", "Usta"],
  ["Landşaft dizayneri", "Usta"],
  ["Efir yağları üzrə mütəxəssis", "Usta"],
  ["Sürücü", "Sürücü"],
  ["Bağban", "İşçi"],
  ["Güllərə qulluq üzrə bağban", "İşçi"],
  ["Fəhlə", "İşçi"],
  ["Xadimə", "İşçi"],
  ["Maşinist", "İşçi"],
  ["Fəvvarə xidmətçisi", "İşçi"],
  ["Bələdçi", "İşçi"],
  ["Anbaş işçisi", "İşçi"],
  ["Rəssam", "İşçi"],
  ["Rəssam-Heykəltəraş", "İşçi"],
  ["Təmir bərpa işləri üzrə usta köməkçisi", "İşçi"],
]

export const DEFAULT_SALARY_CALCULATOR_CONFIG: SalaryCalculatorConfig = {
  departments: [...COEFFICIENT_DEPARTMENTS],
  defaultDepartment: ESAS,
  departmentRules: [{ positionContains: "sürücü", coefficientDepartment: NEQLIYYAT }],
  categories: DEFAULT_CATEGORIES,
  newEmployeeBase: 650,
  licenceBases: { B: 700, C: 850, D: 900, E: 950, X: 1000 },
  distinctions: { F9: 1.05, F8: 1.1, F7: 1.15, F6: 1.2, F5: 1.25, F4: 1.3, F3: 1.35, F2: 1.4, F1: 1.45, F: 1.5 },
  capAtMaximum: false,
  tenureFrom: "hireDate",
  positionCategories: Object.fromEntries(POSITION_CATEGORY_DRAFT.map(([p, c]) => [positionKey(p), c])),
}
