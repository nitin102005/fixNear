"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  Bell,
  BellRing,
  CheckCircle2,
  Eye,
  LoaderCircle,
  MessageCircle,
  RefreshCw,
  ThumbsUp,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import type { NotificationType } from "@/lib/data/notifications";
import { useNotifications } from "./notifications-context";

const META: Record<
  NotificationType,
  { title: string; icon: typeof Bell; tone: string }
> = {
  upvoted: {
    title: "Upvoted your report",
    icon: ThumbsUp,
    tone: "bg-emerald-50 text-[#059669]",
  },
  confirmed: {
    title: "Marked as seen",
    icon: Eye,
    tone: "bg-emerald-50 text-[#059669]",
  },
  commented: {
    title: "New comment",
    icon: MessageCircle,
    tone: "bg-slate-100 text-slate-600",
  },
  resolved: {
    title: "Marked as fixed",
    icon: CheckCircle2,
    tone: "bg-emerald-50 text-[#059669]",
  },
  verified: {
    title: "Community verified",
    icon: BellRing,
    tone: "bg-emerald-50 text-[#059669]",
  },
  rejected: {
    title: "Report rejected",
    icon: XCircle,
    tone: "bg-red-50 text-[#DC2626]",
  },
  status_changed: {
    title: "Status updated",
    icon: Wrench,
    tone: "bg-slate-100 text-slate-600",
  },
};

function detailIsUseful(type: NotificationType, detail: string) {
  if (!detail.trim()) return false;
  return type === "commented" || type === "status_changed" || type === "rejected";
}

export function NotificationsPanel() {
  const {
    open,
    closePanel,
    notifications,
    freshIds,
    loading,
    refreshing,
    error,
    schemaMissing,
    refresh,
  } = useNotifications();

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closePanel();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, closePanel]);

  if (!open) return null;

  const freshCount = freshIds.size;
  const showEmpty = !loading && !notifications.length && !error;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/25 p-3 backdrop-blur-[2px] sm:items-start sm:justify-end sm:p-6">
      <button
        type="button"
        aria-label="Close notifications"
        onClick={closePanel}
        className="absolute inset-0 cursor-default"
      />
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Notifications"
        className="relative z-10 mb-[max(0.25rem,env(safe-area-inset-bottom))] flex max-h-[78vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white/95 shadow-2xl shadow-slate-900/15 backdrop-blur-md sm:mb-0 sm:mt-14"
      >
        <div className="flex items-start gap-3 border-b border-slate-200/70 px-4 py-4 sm:px-5">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#059669] text-white shadow-sm shadow-emerald-900/20">
            <Bell className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold tracking-tight text-slate-900">
                Notifications
              </h2>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  freshCount
                    ? "bg-red-50 text-[#DC2626]"
                    : "bg-emerald-50 text-[#059669]"
                }`}
              >
                {freshCount ? `${freshCount} new` : "All caught up"}
              </span>
            </div>
            <p className="mt-0.5 text-xs leading-5 text-slate-500">
              Upvotes, “seen it” marks, fixes and comments on your reports.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label="Refresh notifications"
              onClick={refresh}
              disabled={refreshing || loading}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              aria-label="Close notifications"
              onClick={closePanel}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
          {error ? (
            <div
              role="alert"
              className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs leading-5 text-amber-950"
            >
              <span className="min-w-0 flex-1">{error}</span>
              <button
                type="button"
                onClick={refresh}
                className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-amber-300 bg-white/80 px-2.5 text-[11px] font-semibold text-amber-900 transition-colors hover:bg-white"
              >
                <RefreshCw className="h-3 w-3" />
                Retry
              </button>
            </div>
          ) : null}

          {schemaMissing && !error ? (
            <p className="mb-3 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-[11px] leading-5 text-slate-500">
              New notifications are counted, but read state is not saved until the
              notifications migration is applied.
            </p>
          ) : null}

          {loading && !notifications.length ? (
            <div className="flex flex-col gap-2" aria-label="Loading notifications">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="flex gap-3 rounded-2xl border border-slate-200/60 bg-slate-50/60 p-3"
                >
                  <span className="h-9 w-9 shrink-0 animate-pulse rounded-xl bg-slate-200" />
                  <div className="flex-1 space-y-2 py-0.5">
                    <span className="block h-3 w-1/2 animate-pulse rounded-full bg-slate-200" />
                    <span className="block h-3 w-4/5 animate-pulse rounded-full bg-slate-100" />
                  </div>
                </div>
              ))}
              <p className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-slate-400">
                <LoaderCircle className="h-3 w-3 animate-spin" />
                Loading notifications…
              </p>
            </div>
          ) : showEmpty ? (
            <div className="flex flex-col items-center px-4 py-10 text-center">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
                <Bell className="h-5 w-5" />
              </span>
              <h3 className="mt-3 text-sm font-semibold text-slate-900">
                No notifications yet
              </h3>
              <p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">
                When neighbours upvote, mark seen, mark fixed or comment on your reports,
                you will see it here.
              </p>
            </div>
          ) : notifications.length ? (
            <ul className="flex flex-col gap-2">
              {notifications.map((item) => {
                const meta = META[item.type] ?? META.status_changed;
                const Icon = meta.icon;
                const isFresh = freshIds.has(item.id);
                return (
                  <li key={item.id}>
                    <Link
                      href={`/post/${item.reportId}`}
                      onClick={closePanel}
                      className={`flex gap-3 rounded-2xl border p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                        isFresh
                          ? "border-emerald-200 bg-emerald-50/60 hover:bg-emerald-50"
                          : "border-slate-200/70 bg-slate-50/50 hover:bg-white"
                      }`}
                    >
                      <span
                        className={`mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.tone}`}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold text-slate-900">
                            {meta.title}
                          </p>
                          {isFresh ? (
                            <span className="shrink-0 rounded-full bg-[#DC2626] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white">
                              New
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-xs leading-5 text-slate-600">
                          <span className="font-medium text-slate-800">
                            {item.actorName}
                          </span>{" "}
                          on “{item.reportTitle}”
                        </p>
                        {detailIsUseful(item.type, item.detail) ? (
                          <p className="mt-1.5 line-clamp-2 rounded-lg bg-white/80 px-2 py-1 text-xs leading-5 text-slate-600">
                            {item.detail}
                          </p>
                        ) : null}
                        <p className="mt-1.5 text-[10px] font-medium text-slate-400">
                          {item.timeAgo}
                        </p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="px-4 py-8 text-center text-xs leading-5 text-slate-500">
              No updates on your reports yet.
            </p>
          )}
        </div>

        <div className="border-t border-slate-200/70 px-4 py-2.5 text-center sm:px-5">
          <Link
            href="/activity"
            onClick={closePanel}
            className="text-xs font-semibold text-[#059669] transition-colors hover:text-emerald-700"
          >
            View all community activity
          </Link>
        </div>
      </section>
    </div>
  );
}
