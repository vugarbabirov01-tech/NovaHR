import { ALL_VALUE, NO_GROUP_VALUE } from "@/types/employee-filters"

/**
 * Group names are what people pick from, so two that differ only in case or
 * spacing ("Şəhər Parkları 2" / "şəhər  parkları 2") count as the same.
 */
export function normalizeGroupName(name: string): string {
  return name.trim().replace(/\s+/g, " ").toLocaleLowerCase("az")
}

export function isGroupNameTaken(
  name: string,
  groups: { id: string; name: string }[],
  excludeId?: string
): boolean {
  const wanted = normalizeGroupName(name)
  return groups.some((group) => group.id !== excludeId && normalizeGroupName(group.name) === wanted)
}

export interface GroupHeadcount {
  /** Undefined for the employees who belong to no group. */
  id?: string
  name?: string
  employees: number
}

/**
 * Active employees per group, in the groups' own order. An archived group is
 * listed only while someone is still in it; those without a group come last.
 */
export function countGroupHeadcounts(
  employees: readonly { employmentStatus: string; employment: { groupId?: string } }[],
  groups: readonly { id: string; name: string; active: boolean }[]
): GroupHeadcount[] {
  const active = employees.filter((employee) => employee.employmentStatus === "active")
  const result: GroupHeadcount[] = groups
    .map((group) => ({
      id: group.id,
      name: group.name,
      active: group.active,
      employees: active.filter((employee) => employee.employment.groupId === group.id).length,
    }))
    .filter((group) => group.active || group.employees > 0)
    .map(({ id, name, employees }) => ({ id, name, employees }))
  const grouped = new Set(groups.map((group) => group.id))
  const without = active.filter((employee) => !grouped.has(employee.employment.groupId ?? "")).length
  return without > 0 ? [...result, { employees: without }] : result
}

/** The Employees list's group filter: every group, no group at all, or one group id. */
export function matchesGroupFilter(groupId: string | undefined, filter: string): boolean {
  if (filter === ALL_VALUE) return true
  if (filter === NO_GROUP_VALUE) return !groupId
  return groupId === filter
}
