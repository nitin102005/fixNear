"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bell } from "lucide-react";
import { useNotifications } from "./notifications-context";

const DISPLAY = { fontFamily: "var(--font-fn-display), var(--font-fn-body), ui-sans-serif, system-ui, sans-serif" };

function badgeLabel(count: number) {
  return count > 99 ? "99+" : String(count);
}

/** Bell that swings every few seconds while there is something unread. */
function RingingBell({ active, className = "" }: { active: boolean; className?: string }) {
  const reduceMotion = useReducedMotion();
  const ring = active && !reduceMotion;
  return (
    <motion.span
      className={`inline-flex origin-top ${className}`}
      animate={ring ? { rotate: [0, -16, 14, -9, 5, 0] } : { rotate: 0 }}
      transition={{ duration: 1.1, ease: "easeInOut", repeat: ring ? Infinity : 0, repeatDelay: 4 }}
    >
      <Bell className="h-4 w-4" />
    </motion.span>
  );
}

/** Count badge that springs in, out, and re-pops whenever the number changes. */
function CountBadge({
  count,
  className,
  children,
}: {
  count: number;
  className: string;
  children?: React.ReactNode;
}) {
  return (
    <AnimatePresence initial={false}>
      {count > 0 ? (
        <motion.span
          key={count}
          aria-hidden="true"
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.4, opacity: 0 }}
          transition={{ type: "spring", stiffness: 520, damping: 18 }}
          className={className}
          style={DISPLAY}
        >
          {children ?? badgeLabel(count)}
        </motion.span>
      ) : null}
    </AnimatePresence>
  );
}

export function SidebarNotificationsButton() {
  const { unreadCount, open, openPanel } = useNotifications();

  return (
    <motion.button
      type="button"
      onClick={openPanel}
      aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
      aria-haspopup="dialog"
      aria-expanded={open}
      whileHover={{ x: 3 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: "spring", stiffness: 400, damping: 26 }}
      className={`group flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/10 ${
        open ? "bg-[#0C0C0D] text-white" : "text-zinc-600 hover:bg-white/80 hover:text-[#0C0C0D]"
      }`}
    >
      <span className="relative inline-flex">
        <RingingBell active={unreadCount > 0 && !open} />
        {unreadCount > 0 ? (
          <span
            aria-hidden="true"
            className={`absolute -right-1.5 -top-1.5 h-2 w-2 rounded-full bg-[#DC2626] ring-2 ${
              open ? "ring-[#0C0C0D]" : "ring-[#F4F3F0]"
            }`}
          />
        ) : null}
      </span>
      <span className="min-w-0 flex-1 text-left tracking-[-0.01em]">Notifications</span>
      <CountBadge
        count={unreadCount}
        className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#DC2626] px-1.5 text-[10px] font-semibold leading-none tabular-nums text-white"
      />
    </motion.button>
  );
}

export function HeaderNotificationsButton() {
  const { unreadCount, open, openPanel } = useNotifications();

  return (
    <motion.button
      type="button"
      onClick={openPanel}
      aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
      aria-haspopup="dialog"
      aria-expanded={open}
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.92 }}
      transition={{ type: "spring", stiffness: 420, damping: 22 }}
      className={`relative inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors duration-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/10 ${
        open
          ? "border-transparent bg-[#0C0C0D] text-white"
          : "border-black/[0.08] bg-white/80 text-zinc-700 hover:border-black/25 hover:text-[#0C0C0D]"
      }`}
    >
      <RingingBell active={unreadCount > 0 && !open} />
      <CountBadge
        count={unreadCount}
        className="absolute -right-1 -top-1 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-semibold leading-none tabular-nums text-white ring-2 ring-[#F4F3F0]"
      />
    </motion.button>
  );
}

/** Sits on the dark mobile bottom bar. Change the ring colour if your bar is not #0C0C0D. */
export function MobileNotificationsButton() {
  const { unreadCount, open, openPanel } = useNotifications();

  return (
    <motion.button
      type="button"
      onClick={openPanel}
      aria-label={unreadCount ? `Notifications, ${unreadCount} unread` : "Notifications"}
      aria-haspopup="dialog"
      aria-expanded={open}
      whileTap={{ scale: 0.9 }}
      transition={{ type: "spring", stiffness: 500, damping: 24 }}
      className={`relative flex min-w-0 flex-1 flex-col items-center gap-1 rounded-full px-1 py-1.5 text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
        open ? "text-white" : "text-zinc-400 hover:text-zinc-200"
      }`}
    >
      {open && (
        <motion.span
          layoutId="fn-mobile-nav-active"
          aria-hidden
          className="absolute inset-0 rounded-full bg-white/10"
          transition={{ type: "spring", stiffness: 420, damping: 34 }}
        />
      )}
      <span className="relative inline-flex">
        <RingingBell active={unreadCount > 0 && !open} className={open ? "text-[#34D399]" : ""} />
        <CountBadge
          count={unreadCount}
          className="absolute -right-2 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[9px] font-semibold leading-none tabular-nums text-white ring-2 ring-[#0C0C0D]"
        />
      </span>
      <span className="relative truncate">Alerts</span>
    </motion.button>
  );
}