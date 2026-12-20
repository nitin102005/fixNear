"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Home,
  LogOut,
  Map,
  MapPin,
  Plus,
  ShieldCheck,
  User,
} from "lucide-react";
import { signOut } from "@/app/actions/auth";
import {
  MobileNotificationsButton,
  SidebarNotificationsButton,
} from "@/components/notifications/notifications-ui";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/nearby-map", label: "Nearby Map", icon: Map },
  { href: "/report", label: "Report", icon: Plus, primary: true },
  { href: "/activity", label: "Activity", icon: Activity },
  { href: "/dashboard/profile", label: "Profile", icon: User },
];

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppSidebar({ role }: { role: string }) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-24 hidden h-[calc(100vh-7.5rem)] w-56 shrink-0 flex-col rounded-3xl border border-slate-200/80 bg-white/75 p-3 shadow-sm shadow-slate-900/5 backdrop-blur-md md:flex">
      <p className="px-3 pb-2 pt-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
        Workspace
      </p>
      <nav aria-label="Primary" className="flex flex-col gap-1">
        {NAV_ITEMS.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          const link = (
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 ${
                item.primary
                  ? "bg-[#059669] text-white shadow-sm shadow-emerald-900/20 hover:bg-emerald-700"
                  : active
                    ? "bg-[#1E293B] text-white"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );

          if (item.href === "/dashboard/profile") {
            return (
              <Fragment key="sidebar-notifications-group">
                <SidebarNotificationsButton />
                {link}
              </Fragment>
            );
          }

          return <Fragment key={item.href}>{link}</Fragment>;
        })}
        {role === "admin" ? (
          <Link
            href="/admin"
            className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors ${
              pathname === "/admin" || pathname.startsWith("/admin/")
                ? "bg-[#1E293B] text-white"
                : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            Admin tools
          </Link>
        ) : null}
      </nav>

      <div className="mt-auto border-t border-slate-200/80 pt-3">
        <div className="flex items-center gap-2 px-3 pb-3 text-xs text-slate-500">
          <MapPin className="h-3.5 w-3.5 text-[#059669]" />
          Civic reporting network
        </div>
        <form action={signOut}>
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-red-50 hover:text-[#DC2626]"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </form>
      </div>
    </aside>
  );
}

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-40 flex w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 items-center justify-between rounded-full border border-slate-700/60 bg-[#1E293B]/95 px-2 py-2 text-slate-300 shadow-2xl shadow-slate-950/25 backdrop-blur-md md:hidden"
    >
      {NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href);
        const Icon = item.icon;

        if (item.primary) {
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label="Report an issue"
              aria-current={active ? "page" : undefined}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#059669] text-white shadow-lg shadow-emerald-950/30 transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <Plus className="h-5 w-5" />
            </Link>
          );
        }

        const link = (
          <Link
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-full px-1 py-1.5 text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40 ${
              active ? "text-white" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Icon className={`h-4 w-4 ${active ? "text-[#34D399]" : ""}`} />
            <span className="truncate">{item.label === "Nearby Map" ? "Map" : item.label}</span>
          </Link>
        );

        if (item.href === "/dashboard/profile") {
          return (
            <Fragment key="mobile-notifications-group">
              <MobileNotificationsButton />
              {link}
            </Fragment>
          );
        }

        return <Fragment key={item.href}>{link}</Fragment>;
      })}
    </nav>
  );
}
