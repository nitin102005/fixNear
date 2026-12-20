import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AppSidebar, MobileBottomNav } from "@/components/app/app-nav";
import { Brand } from "@/components/app/brand";
import { NotificationsProvider } from "@/components/notifications/notifications-provider";
import { HeaderNotificationsButton } from "@/components/notifications/notifications-ui";
import type { Account } from "@/lib/auth/session";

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
  return (
    <NotificationsProvider>
      <div className="relative min-h-dvh">
        <div aria-hidden className="pointer-events-none fixed -left-32 top-20 h-80 w-80 rounded-full bg-emerald-500/8 blur-3xl" />

        <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/75 backdrop-blur-md">
          <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
            <Brand href="/dashboard" size="sm" />
            <div className="flex items-center gap-2">
              <HeaderNotificationsButton />
              <Link
                href="/dashboard/profile"
                aria-label="Open profile"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#1E293B] text-xs font-semibold text-white ring-2 ring-white transition-opacity hover:opacity-90"
              >
                {initialsFor(account) || "U"}
              </Link>
            </div>
          </div>
        </header>

        <div className="relative z-10 mx-auto flex w-full max-w-7xl gap-6 px-4 pb-28 pt-6 sm:px-6 md:pb-10">
          <AppSidebar role={account.role} />

          <main className="mx-auto min-w-0 flex-1 max-w-2xl">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/75 px-3 py-1.5 text-xs font-medium text-slate-600 backdrop-blur-md transition-colors hover:bg-white hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to feed
            </Link>

            <div className="mt-4">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                {title}
              </h1>
              <p className="mt-1.5 text-sm leading-6 text-slate-600">{description}</p>
            </div>

            <div className="mt-6">{children}</div>
          </main>
        </div>

        <MobileBottomNav />
      </div>
    </NotificationsProvider>
  );
}
