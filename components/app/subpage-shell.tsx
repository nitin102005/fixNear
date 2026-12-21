"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { AppSidebar, MobileBottomNav } from "@/components/app/app-nav";
import { Brand } from "@/components/app/brand";
import { NotificationsProvider } from "@/components/notifications/notifications-provider";
import { HeaderNotificationsButton } from "@/components/notifications/notifications-ui";
import type { Account } from "@/lib/auth/session";

const EASE = [0.16, 1, 0.3, 1] as const;

const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.1 -.35'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

function initialsFor(account: Account) {
  const source = account.fullName || account.email || "FN";
  return source
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function SubpageShell({
  account,
  title,
  description,
  backHref = "/dashboard",
  children,
}: {
  account: Account;
  title: string;
  description: string;
  backHref?: string;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const progressX = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.4 });

  return (
    <NotificationsProvider>
      <div className="relative min-h-dvh bg-[#F7F6F3] text-[#0C0C0D] antialiased selection:bg-[#0C0C0D] selection:text-white">
        <style>{`
          .fn-display { font-family: var(--font-fn-display), var(--font-fn-body), ui-sans-serif, system-ui, sans-serif; }
        `}</style>

        {/* whitish matte atmosphere — soft light only, no dark tint, no green */}
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-0"
          style={{
            background:
              "radial-gradient(64rem 30rem at 50% -10%, #FFFFFF 0%, rgba(255,255,255,0) 72%), radial-gradient(36rem 24rem at 100% 35%, rgba(255,255,255,0.75) 0%, rgba(255,255,255,0) 70%)",
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none fixed inset-0 z-0 opacity-[0.06]"
          style={{ backgroundImage: GRAIN }}
        />

        {/* ============================ HEADER ============================ */}
        <header className="sticky top-0 z-30">
          <div className="border-b border-black/[0.06] bg-white/70 backdrop-blur-xl">
            <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
              <Brand href="/dashboard" size="sm" />
              <div className="flex items-center gap-2">
                <HeaderNotificationsButton />
                <motion.div whileHover={{ scale: 1.06 }} whileTap={{ scale: 0.94 }}>
                  <Link
                    href="/dashboard/profile"
                    aria-label="Open profile"
                    className="fn-display inline-flex h-10 w-10 items-center justify-center rounded-full bg-white text-xs font-semibold tracking-wide text-[#0C0C0D] ring-1 ring-inset ring-black/[0.1] shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition-shadow hover:shadow-[0_4px_12px_-4px_rgba(15,23,42,0.18)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/10"
                  >
                    {initialsFor(account) || "U"}
                  </Link>
                </motion.div>
              </div>
            </div>
          </div>

          {/* scroll progress hairline */}
          {!reduceMotion && (
            <motion.div
              aria-hidden
              style={{ scaleX: progressX }}
              className="absolute inset-x-0 bottom-0 h-px origin-left bg-[#0C0C0D]/60"
            />
          )}
        </header>

        {/* ============================ BODY ============================ */}
        <div className="relative z-10 mx-auto flex w-full max-w-7xl gap-6 px-4 pb-28 pt-6 sm:px-6 md:pb-10">
          <AppSidebar role={account.role} />

          <main className="mx-auto min-w-0 max-w-2xl flex-1">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: EASE }}
            >
              <Link
                href={backHref}
                className="group inline-flex items-center gap-1.5 rounded-full border border-black/[0.07] bg-white/80 px-3 py-1.5 text-xs font-semibold text-zinc-600 shadow-[0_1px_2px_rgba(15,23,42,0.04)] backdrop-blur-sm transition-colors hover:border-black/20 hover:bg-white hover:text-[#0C0C0D] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/10"
              >
                <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-300 group-hover:-translate-x-0.5" />
                Back to feed
              </Link>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, ease: EASE, delay: 0.06 }}
              className="mt-4"
            >
              <h1 className="fn-display text-3xl font-semibold leading-[1.05] tracking-[-0.04em] text-[#0C0C0D] sm:text-4xl">
                {title}
              </h1>
              <p className="mt-2 max-w-lg text-sm leading-6 text-zinc-600">{description}</p>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, ease: EASE, delay: 0.14 }}
              className="mt-6"
            >
              {children}
            </motion.div>
          </main>
        </div>

        <MobileBottomNav />
      </div>
    </NotificationsProvider>
  );
}