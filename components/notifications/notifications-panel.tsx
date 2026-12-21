"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  Bell,
  BellRing,
  CheckCircle2,
  Eye,
  MessageCircle,
  RefreshCw,
  ThumbsUp,
  Wrench,
  X,
  XCircle,
} from "lucide-react";
import type { NotificationType } from "@/lib/data/notifications";
import { useNotifications } from "./notifications-context";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Works even where the font variable is not provided by a parent. */
const DISPLAY = { fontFamily: "var(--font-fn-display), var(--font-fn-body), ui-sans-serif, system-ui, sans-serif" };
const BODY = { fontFamily: "var(--font-fn-body), ui-sans-serif, system-ui, sans-serif" };

/* ------------------------------------------------------------------ */
/* META — matte monochrome, no green                                   */
/* ------------------------------------------------------------------ */

const META: Record<NotificationType, { title: string; icon: typeof Bell; tone: string }> = {
  upvoted: {
    title: "Upvoted your report",
    icon: ThumbsUp,
    tone: "bg-[#E8E7E3] text-zinc-700",
  },
  confirmed: {
    title: "Marked as seen",
    icon: Eye,
    tone: "bg-[#E8E7E3] text-zinc-700",
  },
  commented: {
    title: "New comment",
    icon: MessageCircle,
    tone: "bg-[#0C0C0D] text-white",
  },
  resolved: {
    title: "Marked as fixed",
    icon: CheckCircle2,
    tone: "bg-[#0C0C0D] text-white",
  },
  verified: {
    title: "Community verified",
    icon: BellRing,
    tone: "bg-[#0C0C0D] text-white",
  },
  rejected: {
    title: "Report rejected",
    icon: XCircle,
    tone: "bg-red-50 text-[#DC2626]",
  },
  status_changed: {
    title: "Status updated",
    icon: Wrench,
    tone: "bg-[#E8E7E3] text-zinc-700",
  },
};

function detailIsUseful(type: NotificationType, detail: string) {
  if (!detail.trim()) return false;
  return type === "commented" || type === "status_changed" || type === "rejected";
}

function SectionLabel({ children, count }: { children: React.ReactNode; count?: number }) {
  return (
    <div className="mb-2 mt-1 flex items-center gap-2 px-1.5">
      <p className="text-[11px] font-semibold text-zinc-500">{children}</p>
      {typeof count === "number" && (
        <span
          className="rounded-full bg-[#0C0C0D] px-1.5 py-px text-[10px] font-semibold tabular-nums text-white"
          style={DISPLAY}
        >
          {count}
        </span>
      )}
      <span aria-hidden className="h-px flex-1 bg-black/[0.08]" />
    </div>
  );
}

export function NotificationsPanel() {
  const reduceMotion = useReducedMotion();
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

  const freshCount = freshIds.size;
  const showEmpty = !loading && !notifications.length && !error;
  const fresh = notifications.filter((n) => freshIds.has(n.id));
  const earlier = notifications.filter((n) => !freshIds.has(n.id));

  function renderItem(item: (typeof notifications)[number], index: number) {
    const meta = META[item.type] ?? META.status_changed;
    const Icon = meta.icon;
    const isFresh = freshIds.has(item.id);
    return (
      <motion.li
        key={item.id}
        layout="position"
        initial={{ opacity: 0, y: 22 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: EASE, delay: 0.15 + Math.min(index, 6) * 0.05 }}
      >
        <Link
          href={`/post/${item.reportId}`}
          onClick={closePanel}
          className={`group relative flex gap-3.5 rounded-3xl border p-3.5 transition-colors duration-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/10 ${
            isFresh
              ? "border-black/[0.1] bg-white hover:border-black/30"
              : "border-transparent bg-transparent hover:border-black/[0.08] hover:bg-white/70"
          }`}
        >
          {isFresh && (
            <span className="absolute right-4 top-4 flex h-2 w-2">
              {!reduceMotion && (
                <motion.span
                  aria-hidden
                  className="absolute inset-0 rounded-full bg-[#DC2626]"
                  animate={{ scale: [1, 2.6], opacity: [0.55, 0] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
                />
              )}
              <span className="relative h-2 w-2 rounded-full bg-[#DC2626]" />
            </span>
          )}

          <motion.span
            whileHover={reduceMotion ? undefined : { rotate: -8, scale: 1.08 }}
            transition={{ type: "spring", stiffness: 400, damping: 15 }}
            className={`mt-0.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ring-1 ring-inset ring-black/[0.04] ${meta.tone}`}
          >
            <Icon className="h-[18px] w-[18px]" />
          </motion.span>

          <div className="min-w-0 flex-1 pr-4">
            <p
              className="text-[15px] font-semibold leading-tight tracking-[-0.02em] text-[#0C0C0D]"
              style={DISPLAY}
            >
              {meta.title}
            </p>
            <p className="mt-1 text-xs leading-5 text-zinc-600">
              <span className="font-semibold text-[#0C0C0D]">{item.actorName}</span> on “{item.reportTitle}”
            </p>
            {detailIsUseful(item.type, item.detail) ? (
              <p className="mt-2 line-clamp-2 rounded-2xl bg-[#F4F3F0] px-3 py-2 text-xs leading-5 text-zinc-700">
                {item.detail}
              </p>
            ) : null}
            <div className="mt-2 flex items-center justify-between">
              <p className="text-[11px] font-medium text-zinc-400">{item.timeAgo}</p>
              <span
                aria-hidden
                className="inline-flex translate-x-1 items-center gap-1 text-[11px] font-semibold text-[#0C0C0D] opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100"
              >
                View <ArrowUpRight className="h-3 w-3" />
              </span>
            </div>
          </div>
        </Link>
      </motion.li>
    );
  }

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="notifications"
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0C0C0D]/45 p-3 backdrop-blur-sm sm:items-start sm:justify-end sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.3 }}
          style={BODY}
        >
          <button
            type="button"
            aria-label="Close notifications"
            onClick={closePanel}
            className="absolute inset-0 cursor-default"
          />

          <motion.section
            role="dialog"
            aria-modal="true"
            aria-label="Notifications"
            initial={{ y: 56, scale: 0.97, opacity: 0 }}
            animate={{ y: 0, scale: 1, opacity: 1 }}
            exit={{ y: 36, scale: 0.98, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className="relative z-10 mb-[max(0.25rem,env(safe-area-inset-bottom))] flex max-h-[80dvh] w-full max-w-md origin-top-right flex-col overflow-hidden rounded-[2rem] bg-[#F4F3F0] sm:mb-0 sm:mt-14"
          >
            {/* header */}
            <div className="flex items-start gap-3.5 px-5 pb-4 pt-5">
              <motion.span
                animate={
                  freshCount && !reduceMotion ? { rotate: [0, -14, 12, -8, 6, 0] } : { rotate: 0 }
                }
                transition={{ duration: 1.1, ease: "easeInOut", repeat: freshCount ? Infinity : 0, repeatDelay: 3.5 }}
                className="relative inline-flex h-11 w-11 shrink-0 origin-top items-center justify-center rounded-2xl bg-[#0C0C0D] text-white"
              >
                <Bell className="h-5 w-5" />
                {freshCount ? (
                  <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-[#F4F3F0] bg-[#DC2626]" />
                ) : null}
              </motion.span>

              <div className="min-w-0 flex-1">
                <h2
                  className="text-2xl font-semibold leading-none tracking-[-0.04em] text-[#0C0C0D]"
                  style={DISPLAY}
                >
                  Notifications
                </h2>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.p
                    key={freshCount ? "new" : "clear"}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.25 }}
                    className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      freshCount ? "bg-red-50 text-[#DC2626]" : "bg-[#E8E7E3] text-zinc-700"
                    }`}
                  >
                    {!freshCount && <CheckCircle2 className="h-3 w-3 text-zinc-500" />}
                    {freshCount ? `${freshCount} new ${freshCount === 1 ? "update" : "updates"}` : "You're all caught up"}
                  </motion.p>
                </AnimatePresence>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <motion.button
                  type="button"
                  aria-label="Refresh notifications"
                  onClick={refresh}
                  disabled={refreshing || loading}
                  whileTap={{ scale: 0.9 }}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#E8E7E3] text-zinc-600 transition-colors hover:bg-[#CFCDC7] hover:text-[#0C0C0D] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/10 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
                </motion.button>
                <button
                  type="button"
                  aria-label="Close notifications"
                  onClick={closePanel}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#E8E7E3] text-zinc-600 transition-all duration-300 hover:rotate-90 hover:bg-[#CFCDC7] hover:text-[#0C0C0D] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/10"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* body */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 sm:px-4">
              <AnimatePresence>
                {error ? (
                  <motion.div
                    key="err"
                    role="alert"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-900/10 bg-amber-50 px-3.5 py-2.5 text-xs leading-5 text-amber-950">
                      <span className="min-w-0 flex-1">{error}</span>
                      <button
                        type="button"
                        onClick={refresh}
                        className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full bg-[#0C0C0D] px-3 text-[11px] font-semibold text-white transition-colors hover:bg-zinc-800"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Retry
                      </button>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>

              {schemaMissing && !error ? (
                <p className="mb-3 rounded-2xl bg-[#E8E7E3] px-3.5 py-2.5 text-[11px] leading-5 text-zinc-600">
                  New notifications are counted, but read state is not saved until the notifications
                  migration is applied.
                </p>
              ) : null}

              {loading && !notifications.length ? (
                <div className="flex flex-col gap-2.5" aria-label="Loading notifications" aria-busy="true">
                  {[0, 1, 2].map((item) => (
                    <motion.div
                      key={item}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.6, ease: EASE, delay: item * 0.08 }}
                      className="flex gap-3.5 rounded-3xl bg-white/70 p-3.5"
                    >
                      <span className="h-10 w-10 shrink-0 animate-pulse rounded-2xl bg-[#E8E7E3]" />
                      <div className="flex-1 space-y-2.5 py-1">
                        <span className="block h-3 w-1/2 animate-pulse rounded-full bg-[#E8E7E3]" />
                        <span className="block h-3 w-4/5 animate-pulse rounded-full bg-[#E8E7E3]/70" />
                      </div>
                    </motion.div>
                  ))}
                </div>
              ) : showEmpty ? (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.8, ease: EASE }}
                  className="flex flex-col items-center px-4 py-12 text-center"
                >
                  <motion.span
                    animate={reduceMotion ? undefined : { rotate: [0, -12, 10, -6, 0] }}
                    transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 2.5, ease: "easeInOut" }}
                    className="inline-flex h-14 w-14 origin-top items-center justify-center rounded-2xl bg-[#E8E7E3] text-zinc-600 ring-1 ring-inset ring-black/[0.04]"
                  >
                    <Bell className="h-6 w-6" />
                  </motion.span>
                  <h3
                    className="mt-5 text-xl font-semibold tracking-[-0.03em] text-[#0C0C0D]"
                    style={DISPLAY}
                  >
                    Nothing yet
                  </h3>
                  <p className="mt-1.5 max-w-xs text-xs leading-5 text-zinc-600">
                    When neighbours upvote, mark seen, mark fixed or comment on your reports, you will see it here.
                  </p>
                </motion.div>
              ) : notifications.length ? (
                <div className="flex flex-col gap-1">
                  {fresh.length > 0 && (
                    <section>
                      <SectionLabel count={fresh.length}>New</SectionLabel>
                      <ul className="flex flex-col gap-1.5">{fresh.map((n, i) => renderItem(n, i))}</ul>
                    </section>
                  )}
                  {earlier.length > 0 && (
                    <section className={fresh.length ? "mt-3" : ""}>
                      {fresh.length > 0 && <SectionLabel>Earlier</SectionLabel>}
                      <ul className="flex flex-col gap-1.5">
                        {earlier.map((n, i) => renderItem(n, i + fresh.length))}
                      </ul>
                    </section>
                  )}
                </div>
              ) : (
                <p className="px-4 py-8 text-center text-xs leading-5 text-zinc-500">
                  No updates on your reports yet.
                </p>
              )}
            </div>

            {/* footer */}
            <div className="px-4 pb-4 pt-2">
              <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href="/activity"
                  onClick={closePanel}
                  className="group inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0C0C0D] text-sm font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/20"
                >
                  View all community activity
                  <ArrowUpRight className="h-4 w-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                </Link>
              </motion.div>
            </div>
          </motion.section>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}