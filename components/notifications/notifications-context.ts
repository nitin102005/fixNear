"use client";

import { createContext, useContext } from "react";
import type { AppNotification } from "@/lib/data/notifications";

export type NotificationsContextValue = {
  notifications: AppNotification[];
  unreadCount: number;
  /** Ids that were unread when the panel was last opened; highlighted as new. */
  freshIds: ReadonlySet<number>;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  schemaMissing: boolean;
  open: boolean;
  openPanel: () => void;
  closePanel: () => void;
  refresh: () => void;
};

export const NotificationsContext =
  createContext<NotificationsContextValue | null>(null);

export function useNotifications() {
  const context = useContext(NotificationsContext);
  if (!context) {
    throw new Error("useNotifications must be used inside NotificationsProvider");
  }
  return context;
}
