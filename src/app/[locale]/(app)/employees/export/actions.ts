"use server"

import { requireAccess } from "@/lib/auth/access"

import { findAllEmployees } from "@/repositories/employee-repository"
import { findAllEmployeeGroups } from "@/repositories/employee-group-repository"
import { profileToExportRow } from "@/lib/employee-export/profile-to-export-row"
import { buildExportFile, type BuiltExportFile } from "@/lib/employee-export/build-export-file"
import type { ExportFormat, ExportType } from "@/lib/employee-export/types"

/**
 * Runs entirely server-side — building the workbook for even 10,000+ rows
 * here never blocks the client; the only client-side work is decoding the
 * returned base64 into a download, which is negligible regardless of row
 * count.
 */
export async function exportEmployeesAction(
  ids: string[],
  format: ExportFormat,
  exportType: ExportType
): Promise<BuiltExportFile> {
  await requireAccess({ permission: "REPORTS_EXPORT", wholeOrganization: true })
  const idSet = new Set(ids)
  const [employees, groups] = await Promise.all([findAllEmployees(), findAllEmployeeGroups()])
  const groupNames = new Map(groups.map((group) => [group.id, group.name]))
  const profiles = employees.filter((employee) => idSet.has(employee.id))
  const rows = profiles.map((profile) => profileToExportRow(profile, exportType, groupNames))
  return buildExportFile(rows, format, exportType)
}
