import { Suspense } from "react";
import {
  AdminDashboard,
  type AdminStats,
  type CriticalReportItem,
} from "@/components/admin/admin-dashboard";
import { SubpageShell } from "@/components/app/subpage-shell";
import { listAccountsForAdmin, requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/utils/server";

const EMPTY_STATS: AdminStats = {
  total_users: 0,
  total_posts: 0,
  critical_posts: 0,
  solved_posts: 0,
  by_category: [],
  by_status: [],
};

async function AdminScreen() {
  const admin = await requireAdmin();
  const supabase = await createClient();

  const [usersResult, statsResult, criticalResult] = await Promise.all([
    listAccountsForAdmin(),
    supabase.rpc("get_admin_dashboard_stats"),
    supabase
      .from("reports")
      .select(
        `id, title, category, status, city, area, latitude, longitude,
         upvotes_count, criticality_score, escalated_at,
         report_images ( url, position )`,
      )
      .eq("is_critical", true)
      .order("criticality_score", { ascending: false })
      .order("upvotes_count", { ascending: false }),
  ]);

  const stats: AdminStats =
    !statsResult.error && statsResult.data
      ? {
          ...EMPTY_STATS,
          ...(statsResult.data as Partial<AdminStats>),
        }
      : EMPTY_STATS;

  const statsError = statsResult.error
    ? "Analytics RPC is not ready yet. Run supabase/migrations/002_system_upgrades.sql in Supabase SQL editor."
    : null;

  const criticalReports: CriticalReportItem[] = (criticalResult.data ?? []).map((row) => {
    const sortedImages = [...(row.report_images ?? [])].sort((a, b) => a.position - b.position);
    return {
      id: row.id,
      title: row.title,
      category: row.category,
      status: row.status,
      city: row.city ?? "",
      area: row.area ?? "",
      latitude: row.latitude ?? null,
      longitude: row.longitude ?? null,
      upvotesCount: row.upvotes_count ?? 0,
      criticalityScore: row.criticality_score ?? 0,
      escalatedAt: row.escalated_at ?? null,
      imageUrl: sortedImages[0]?.url ?? null,
    };
  });

  const criticalError = criticalResult.error
    ? "Critical reports could not be loaded yet. Run supabase/migrations/002_system_upgrades.sql in Supabase SQL editor."
    : null;

  return (
    <SubpageShell
      account={admin}
      title="Admin tools"
      description={`Signed in as ${admin.email}. Monitor civic KPIs, escalated critical reports, and account roles.`}
    >
      <AdminDashboard
        adminId={admin.id}
        stats={stats}
        statsError={statsError}
        criticalReports={criticalReports}
        criticalError={criticalError}
        users={usersResult.users}
        usersError={usersResult.error}
      />
    </SubpageShell>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center px-4">
          <p className="rounded-full border border-slate-200 bg-white/75 px-4 py-2 text-sm text-slate-500 backdrop-blur-md">
            Loading admin tools…
          </p>
        </main>
      }
    >
      <AdminScreen />
    </Suspense>
  );
}
