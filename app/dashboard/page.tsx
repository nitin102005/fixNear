import { Suspense } from "react";
import { DashboardClient } from "@/components/dashboard/dashboard-client";
import { requireAccount } from "@/lib/auth/session";
import { listRecentEvents, listReports } from "@/lib/data/reports";

async function DashboardScreen({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  const account = await requireAccount("/dashboard");
  const params = await searchParams;
  const [{ posts, error: feedError }, { events }] = await Promise.all([
    listReports(),
    listRecentEvents(12),
  ]);

  return (
    <DashboardClient
      account={account}
      posts={posts}
      notifications={events}
      feedError={feedError}
      initialMessage={params.message}
      profileWarning={account.profileWarning}
    />
  );
}

export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>;
}) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardScreen searchParams={searchParams} />
    </Suspense>
  );
}

function DashboardSkeleton() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white/75 p-6 shadow-xl shadow-slate-900/5 backdrop-blur-md">
        <div className="mx-auto h-10 w-10 animate-pulse rounded-2xl bg-slate-200" />
        <div className="mx-auto mt-5 h-5 w-44 animate-pulse rounded-full bg-slate-200" />
        <div className="mx-auto mt-3 h-4 w-60 animate-pulse rounded-full bg-slate-100" />
        <div className="mt-7 h-12 w-full animate-pulse rounded-full bg-slate-100" />
        <p className="mt-4 text-center text-xs text-slate-400">Loading your civic feed…</p>
      </div>
    </main>
  );
}
