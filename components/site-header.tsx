import Link from "next/link";
import { connection } from "next/server";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/actions/auth";
import { Brand } from "@/components/app/brand";
import { getAccount } from "@/lib/auth/session";

export async function SiteHeader() {
  await connection();
  const account = await getAccount();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/75 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Brand href="/dashboard" size="sm" />

        <nav className="flex items-center gap-2 text-sm">
          {account ? (
            <>
              <Link
                href="/dashboard"
                className="rounded-full px-3 py-2 font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                Dashboard
              </Link>
              <Link
                href="/dashboard/profile"
                className="hidden rounded-full px-3 py-2 font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 sm:inline-flex"
              >
                Profile
              </Link>
              {account.role === "admin" ? (
                <Link
                  href="/admin"
                  className="rounded-full px-3 py-2 font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                >
                  Admin
                </Link>
              ) : null}

              <form action={signOut}>
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Log out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-full px-3.5 py-2 font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
              >
                Login
              </Link>
              <Link
                href="/signup"
                className="inline-flex h-9 items-center rounded-full bg-[#1E293B] px-4 text-sm font-medium text-white transition-colors hover:bg-slate-700"
              >
                Create an Account
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

export function SiteHeaderFallback() {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/70 bg-white/75 backdrop-blur-md">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <span className="text-base font-semibold tracking-tight text-slate-900">FixNear</span>
        <span className="text-sm text-slate-400">Checking session…</span>
      </div>
    </header>
  );
}
