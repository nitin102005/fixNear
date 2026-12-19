import Link from "next/link";
import { Suspense } from "react";
import { requireAccount } from "@/lib/auth/session";

async function DashboardScreen({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const account = await requireAccount("/dashboard");
  const params = await searchParams;
  const name = account.fullName || account.email || "there";

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-12">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Welcome, {name}</h1>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">
          This is your user dashboard. Your role is{" "}
          <span className="font-medium text-zinc-900 dark:text-zinc-100">{account.role}</span>.
        </p>
      </div>
      {params.message ? (
        <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100">
          {params.message.slice(0, 180)}
        </p>
      ) : null}
      {account.profileWarning ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
          {account.profileWarning}
        </p>
      ) : null}
      <section className="rounded-xl border border-zinc-200 p-5 dark:border-zinc-800">
        <h2 className="font-medium">What you can do</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          <li>View and edit your own name on the profile page.</li>
          <li>Create and follow local reports once that flow is added.</li>
          <li>Edit or delete only your own open reports. Status changes stay with admins.</li>
        </ul>
        <div className="mt-5 flex gap-4 text-sm">
          <Link className="underline" href="/dashboard/profile">
            Edit profile
          </Link>
          {account.role === "admin" ? (
            <Link className="underline" href="/admin">
              Open admin tools
            </Link>
          ) : null}
        </div>
      </section>
    </main>
  );
}

export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  return (
    <Suspense
      fallback={<p className="px-6 py-12 text-sm text-zinc-500">Loading your dashboard…</p>}
    >
      <DashboardScreen searchParams={searchParams} />
    </Suspense>
  );
}
