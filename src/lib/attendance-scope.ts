import type { AttendanceTenantSummary } from "@/types/integrations/attendance"

/** Case/spacing-insensitive key for matching AttendanceQR's free-text
 * location names against Nova's branch names and work locations. */
export function locationKey(value: string): string {
  return value.toLocaleLowerCase("az").replace(/\s+/g, " ").trim()
}

/**
 * Keeps only the rows whose location belongs to the user's branches and
 * recomputes the board counts from them (the provider derives the counts
 * from the rows the same way). AttendanceQR rows carry a location NAME, not
 * a Nova branch id, so the match is by name — a row whose location matches
 * none of the user's branches is hidden, never shown by default.
 */
export function restrictAttendanceToLocations(
  summary: AttendanceTenantSummary,
  allowedLocationNames: Iterable<string>
): AttendanceTenantSummary {
  const allowed = new Set(Array.from(allowedLocationNames, locationKey))
  const rows = summary.rows.filter((row) => allowed.has(locationKey(row.locationName)))
  return {
    ...summary,
    rows,
    totalCheckIns: rows.filter((row) => row.checkInAt !== null).length,
    totalCheckOuts: rows.filter((row) => row.checkOutAt !== null).length,
    lateCount: rows.filter((row) => row.status === "Late").length,
    absentCount: rows.filter((row) => row.status === "Absent").length,
    stillAtWorkCount: rows.filter((row) => row.status === "Incomplete").length,
  }
}
