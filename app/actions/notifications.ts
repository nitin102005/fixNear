"use server";

import {
  listMyNotifications,
  markMyNotificationsRead,
  type AppNotification,
} from "@/lib/data/notifications";

export type FetchNotificationsResult =
  | {
      ok: true;
      notifications: AppNotification[];
      unreadCount: number;
      schemaMissing: boolean;
    }
  | { ok: false; message: string };

export type MarkNotificationsResult =
  | { ok: true }
  | { ok: false; message: string };

export async function fetchNotificationsAction(): Promise<FetchNotificationsResult> {
  const result = await listMyNotifications();

  if (result.error) {
    return { ok: false, message: result.error };
  }

  return {
    ok: true,
    notifications: result.notifications,
    unreadCount: result.unreadCount,
    schemaMissing: result.schemaMissing,
  };
}

export async function markNotificationsReadAction(
  ids?: number[],
): Promise<MarkNotificationsResult> {
  return markMyNotificationsRead(ids);
}
