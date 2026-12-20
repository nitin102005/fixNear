"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";

const HIDDEN_EXACT = new Set([
  "/",
  "/login",
  "/signup",
  "/signup/verify",
  "/forgot-password",
  "/reset-password",
  "/dashboard",
  "/nearby-map",
  "/activity",
  "/report",
]);

const HIDDEN_PREFIXES = [
  "/dashboard",
  "/admin",
  "/nearby-map",
  "/activity",
  "/report",
  "/post/",
  "/auth/",
];

export function SiteHeaderGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const hidden = HIDDEN_EXACT.has(pathname) || HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  return hidden ? null : <>{children}</>;
}
