"use server"

import { getSession } from "@/lib/auth/session"
import { resolveScope } from "@/lib/auth/access"
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notifications/notification-service"
import type { NotificationView } from "@/lib/notifications/notification-types"

export interface NotificationsSnapshot {
  items: NotificationView[]
  unread: number
}

/** Notifications describe employees organisation-wide (contract ends,
 * birthdays, ...), so only users with organisation-wide employee access get
 * them; a branch-scoped user (tabelçi) sees none. */
async function canUseNotifications(): Promise<boolean> {
  const session = await getSession()
  if (!session) return false
  const scope = await resolveScope(session, "EMPLOYEES_VIEW")
  return scope.granted && scope.all
}

export async function getNotificationsAction(): Promise<NotificationsSnapshot> {
  if (!(await canUseNotifications())) return { items: [], unread: 0 }
  try {
    return await listNotifications()
  } catch (error) {
    console.error("[notifications] could not load", error)
    return { items: [], unread: 0 }
  }
}

export async function markNotificationReadAction(id: string): Promise<void> {
  if (!(await canUseNotifications())) return
  try {
    await markNotificationRead(id)
  } catch (error) {
    console.error("[notifications] could not mark read", error)
  }
}

export async function markAllNotificationsReadAction(): Promise<void> {
  if (!(await canUseNotifications())) return
  try {
    await markAllNotificationsRead()
  } catch (error) {
    console.error("[notifications] could not mark all read", error)
  }
}
