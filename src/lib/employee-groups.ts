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
