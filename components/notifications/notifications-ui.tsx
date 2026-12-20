"use client";

import { Bell } from "lucide-react";
import { useNotifications } from "./notifications-context";

function badgeLabel(count: number) {
  return count > 99 ? "99+" : String(count);
}

export function SidebarNotificationsButton() {
  const { unreadCount, open, openPanel } = useNotifications();

  return (
    <button
      type="button"
      onClick={openPanel}
      aria-label={
        unreadCount
          ? `Notifications, ${unreadCount} unread`
          : "Notifications"
      }
      aria-haspopup="dialog"
      aria-expanded={open}
      className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
        open
          ? "bg-[#059669] text-white shadow-sm shadow-emerald-900/20"
          : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
      }`}
    >
      <span className="relative inline-flex">
        <Bell className="h-4 w-4" />
        {unreadCount > 0 ? (
          <span
            aria-hidden="true"
            className="absolute -right-1.5 -top-1.5 h-2 w-2 rounded-full bg-[#DC2626] ring-2 ring-white"
          />
        ) : null}
      </span>
      <span className="min-w-0 flex-1 text-left">Notifications</span>
      {unreadCount > 0 ? (
        <span
          aria-hidden="true"
          className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#DC2626] px-1.5 text-[10px] font-semibold leading-none text-white shadow-sm shadow-red-900/20"
        >
          {badgeLabel(unreadCount)}
        </span>
      ) : null}
    </button>
  );
}

export function HeaderNotificationsButton() {
  const { unreadCount, open, openPanel } = useNotifications();

  return (
    <button
      type="button"
      onClick={openPanel}
      aria-label={
        unreadCount
          ? `Notifications, ${unreadCount} unread`
          : "Notifications"
      }
      aria-haspopup="dialog"
      aria-expanded={open}
      className={`relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white/80 text-slate-600 transition-colors hover:bg-white hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
        open ? "text-[#059669] ring-2 ring-emerald-500/30" : ""
      }`}
    >
      <Bell className="h-4 w-4" />
      {unreadCount > 0 ? (
        <span
          aria-hidden="true"
          className="absolute -right-1 -top-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold leading-none text-white shadow-sm ring-2 ring-white"
        >
          {badgeLabel(unreadCount)}
        </span>
      ) : null}
    </button>
  );
}

export function MobileNotificationsButton() {
  const { unreadCount, open, openPanel } = useNotifications();

  return (
    <button
      type="button"
      onClick={openPanel}
      aria-label={
        unreadCount
          ? `Notifications, ${unreadCount} unread`
          : "Notifications"
      }
      aria-haspopup="dialog"
      aria-expanded={open}
      className={`relative flex min-w-0 flex-1 flex-col items-center gap-1 rounded-full px-1 py-1.5 text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
        open ? "text-white" : "text-slate-400 hover:text-slate-200"
      }`}
    >
      <span className="relative inline-flex">
        <Bell className={`h-4 w-4 ${open ? "text-[#34D399]" : ""}`} />
        {unreadCount > 0 ? (
          <span
            aria-hidden="true"
            className="absolute -right-2 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[9px] font-bold leading-none text-white ring-2 ring-[#1E293B]"
          >
            {badgeLabel(unreadCount)}
          </span>
        ) : null}
      </span>
      <span className="truncate">Alerts</span>
    </button>
  );
}
