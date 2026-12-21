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

/* Mobile shows 4 items + centered +. Profile stays desktop-only. */
const MOBILE_NAV_ITEMS = NAV_ITEMS.filter((item) => item.href !== "/dashboard/profile");

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppSidebar({ role }: { role: string }) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-24 hidden h-[calc(100vh-7.5rem)] w-56 shrink-0 flex-col overflow-hidden rounded-[2rem] border border-black/[0.07] bg-white/70 p-3 backdrop-blur-sm md:flex">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-black/10 to-transparent"
      />

      <p className="px-3 pb-2 pt-2 text-[11px] font-semibold text-zinc-500">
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
              className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/10 ${
                item.primary
                  ? "bg-[#0C0C0D] text-white hover:bg-zinc-800"
                  : active
                    ? "bg-[#0C0C0D] text-white"
                    : "text-zinc-600 hover:bg-black/[0.04] hover:text-[#0C0C0D]"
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
                ? "bg-[#0C0C0D] text-white"
                : "text-zinc-600 hover:bg-black/[0.04] hover:text-[#0C0C0D]"
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            Admin tools
          </Link>
        ) : null}
      </nav>

      <div className="mt-auto border-t border-black/[0.07] pt-3">
        <div className="flex items-center gap-2 px-3 pb-3 text-xs text-zinc-500">
          <MapPin className="h-3.5 w-3.5 text-zinc-400" />
          Civic reporting network
        </div>
        <form action={signOut}>
          <button
            type="submit"
            className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium text-zinc-600 transition-colors hover:bg-red-50 hover:text-[#DC2626] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/10"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </form>
      </div>
    </aside>
  );
}

/* ------------------------------------------------------------------ */
/* Mobile bottom nav — 4 items + centered floating +                   */
/* ------------------------------------------------------------------ */

function MobileNavLink({
  item,
  active,
}: {
  item: (typeof NAV_ITEMS)[number];
  active: boolean;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-full px-1 py-1.5 text-[10px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/10 ${
        active ? "text-[#0C0C0D]" : "text-zinc-500 hover:text-zinc-800"
      }`}
    >
      <Icon className={`h-[18px] w-[18px] ${active ? "text-[#0C0C0D]" : ""}`} />
      <span className="truncate">{item.label === "Nearby Map" ? "Map" : item.label}</span>
    </Link>
  );
}

export function MobileBottomNav() {
  const pathname = usePathname();

  const left = MOBILE_NAV_ITEMS.filter(
    (i) => i.href === "/dashboard" || i.href === "/nearby-map",
  );
  const right = MOBILE_NAV_ITEMS.filter((i) => i.href === "/activity");
  const primary = MOBILE_NAV_ITEMS.find((i) => i.primary)!;

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-40 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 md:hidden"
    >
      <div className="relative flex items-stretch rounded-full border border-black/[0.07] bg-[#F4F3F0]/90 px-2 py-2 text-zinc-500 shadow-[0_12px_32px_-12px_rgba(15,23,42,0.25)] backdrop-blur-xl">
        {/* left group — 2 equal slots: Home, Map */}
        <div className="flex flex-1 items-center">
          {left.map((item) => (
            <MobileNavLink key={item.href} item={item} active={isActive(pathname, item.href)} />
          ))}
        </div>

        {/* center spacer reserved for the floating + */}
        <div aria-hidden className="w-14 shrink-0" />

        {/* right group — 2 equal slots: Activity, Notifications */}
        <div className="flex flex-1 items-center">
          {right.map((item) => (
            <MobileNavLink key={item.href} item={item} active={isActive(pathname, item.href)} />
          ))}
          <div className="flex min-w-0 flex-1 items-center justify-center">
            <MobileNotificationsButton />
          </div>
        </div>

        {/* floating + — dead center, lifted above the bar */}
        <Link
          href={primary.href}
          aria-label="Report an issue"
          aria-current={isActive(pathname, primary.href) ? "page" : undefined}
          className="absolute left-1/2 top-0 z-10 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#0C0C0D] text-white shadow-[0_10px_24px_-8px_rgba(15,23,42,0.45)] ring-4 ring-[#F7F6F3] transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/20"
        >
          <Plus className="h-5 w-5" />
        </Link>
      </div>
    </nav>
  );
}