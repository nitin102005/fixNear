"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import {
  fetchNotificationsAction,
  markNotificationsReadAction,
} from "@/app/actions/notifications";
import type { AppNotification } from "@/lib/data/notifications";
import {
  NotificationsContext,
  type NotificationsContextValue,
} from "./notifications-context";
import { NotificationsPanel } from "./notifications-panel";

const POLL_MS = 45_000;

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [freshIds, setFreshIds] = useState<ReadonlySet<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [schemaMissing, setSchemaMissing] = useState(false);
  const [open, setOpen] = useState(false);

  const mountedRef = useRef(true);
  const openRef = useRef(false);
  const loadedRef = useRef(false);
  const inflightRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const load = useCallback(async (mode: "initial" | "refresh" | "silent") => {
    if (inflightRef.current) return;
    inflightRef.current = true;
    if (mode === "initial") setLoading(true);
    if (mode === "refresh") setRefreshing(true);

    try {
      const result = await fetchNotificationsAction();
      if (!mountedRef.current) return;
      if (!result.ok) {
        setError(result.message);
        return;
      }
      loadedRef.current = true;
      setNotifications(result.notifications);
      setUnreadCount(result.unreadCount);
      setSchemaMissing(result.schemaMissing);
      setError(null);
    } catch {
      if (mountedRef.current) {
        setError("Notifications could not be loaded. Try refreshing.");
      }
    } finally {
      inflightRef.current = false;
      if (mountedRef.current) {
        if (mode === "initial") setLoading(false);
        if (mode === "refresh") setRefreshing(false);
      }
    }
  }, []);

  // Load on first mount and whenever the user moves to another page.
  useEffect(() => {
    void load(loadedRef.current ? "silent" : "initial");
  }, [pathname, load]);

  // Lightweight background refresh while the tab is visible.
  useEffect(() => {
    function refreshSilently() {
      if (document.visibilityState === "visible" && !openRef.current) {
        void load("silent");
      }
    }
    const timer = window.setInterval(refreshSilently, POLL_MS);
    window.addEventListener("focus", refreshSilently);
    document.addEventListener("visibilitychange", refreshSilently);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshSilently);
      document.removeEventListener("visibilitychange", refreshSilently);
    };
  }, [load]);

  const closePanel = useCallback(() => {
    openRef.current = false;
    setOpen(false);
    setFreshIds(new Set());
  }, []);

  const openPanel = useCallback(() => {
    openRef.current = true;
    setOpen(true);

    const unread = notifications.filter((item) => !item.read);
    setFreshIds(new Set(unread.map((item) => item.id)));
    if (!unread.length) return;

    // Clear the badge right away, then persist the read receipts.
    setNotifications((items) =>
      items.map((item) => (item.read ? item : { ...item, read: true })),
    );
    setUnreadCount(0);

    const ids = unread.map((item) => item.id);
    void (async () => {
      try {
        const result = await markNotificationsReadAction(ids);
        if (!mountedRef.current) return;
        if (!result.ok) {
          setError(result.message);
          setSchemaMissing(true);
          void load("silent");
        }
      } catch {
        if (mountedRef.current) {
          setError("Notifications could not be marked as seen. Try again.");
        }
      }
    })();
  }, [load, notifications]);

  const refresh = useCallback(() => {
    void load("refresh");
  }, [load]);

  const value = useMemo<NotificationsContextValue>(
    () => ({
      notifications,
      unreadCount,
      freshIds,
      loading,
      refreshing,
      error,
      schemaMissing,
      open,
      openPanel,
      closePanel,
      refresh,
    }),
    [
      notifications,
      unreadCount,
      freshIds,
      loading,
      refreshing,
      error,
      schemaMissing,
      open,
      openPanel,
      closePanel,
      refresh,
    ],
  );

  return (
    <NotificationsContext.Provider value={value}>
      {children}
      <NotificationsPanel />
    </NotificationsContext.Provider>
  );
}
