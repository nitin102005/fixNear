import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { buttonClassName } from "@/components/auth/styles";
import { getAccount } from "@/lib/auth/session";

export async function SiteHeader() {
  const account = await getAccount();

  return (
    <header className="border-b border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-6 py-4">
        <Link href="/" className="text-sm font-semibold tracking-tight">
          FixNear
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          {account ? (
            <>
              <Link href="/dashboard">Dashboard</Link>
              <Link href="/dashboard/profile">Profile</Link>
              {account.role === "admin" ? <Link href="/admin">Admin</Link> : null}
              <form action={signOut}>
                <button type="submit" className={`${buttonClassName} h-9`}>
                  Log out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login">Log in</Link>
              <Link href="/signup" className={`${buttonClassName} h-9`}>
                Sign up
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
    <header className="border-b border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-4">
        <span className="text-sm font-semibold tracking-tight">FixNear</span>
        <span className="text-sm text-zinc-500">Checking session…</span>
      </div>
    </header>
  );
}
