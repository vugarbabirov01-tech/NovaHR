"use server"

import { AccessDeniedError, requireAccess } from "@/lib/auth/access"
import { runGlobalSearch } from "@/lib/global-search/global-search-service"
import type { GlobalSearchResponse } from "@/types/global-search"

/**
 * The one server boundary Global Search crosses — employee PII (phone,
 * email, FIN) is filtered here, server-side, and only the small matched
 * result set (title/subtitle/href, max 5 per category) ever reaches the
 * browser. A client-side implementation would have needed the full
 * employee directory shipped to every page just to search it, which this
 * avoids entirely.
 */
export async function globalSearchAction(query: string): Promise<GlobalSearchResponse> {
  // Employee results are filtered to the user's branch scope in the service.
  try {
    const { scope } = await requireAccess({ permission: "EMPLOYEES_VIEW" })
    return await runGlobalSearch(query, scope)
  } catch (error) {
    if (error instanceof AccessDeniedError) return { query, categories: [] }
    throw error
  }
}
