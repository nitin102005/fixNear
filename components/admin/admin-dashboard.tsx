"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  FileText,
  Navigation,
  ThumbsUp,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { RoleForm } from "@/components/auth/role-form";
import type { ManagedUser } from "@/lib/auth/session";
import { STATUS_LABELS, type PostStatus } from "@/lib/data/posts";

export type AdminStats = {
  total_users: number;
  total_posts: number;
  critical_posts: number;
  solved_posts: number;
  by_category: { category: string; count: number }[];
  by_status: { status: string; count: number }[];
};

export type CriticalReportItem = {
  id: string;
  title: string;
  category: string;
  status: string;
  city: string;
  area: string;
  latitude: number | null;
  longitude: number | null;
  upvotesCount: number;
  criticalityScore: number;
  escalatedAt: string | null;
  imageUrl: string | null;
};

type TabKey = "overview" | "critical" | "users";

const CATEGORY_COLORS = ["#0f172a", "#059669", "#0284c7", "#d97706"];
const STATUS_COLORS: Record<string, string> = {
  open: "#64748b",
  in_progress: "#0f172a",
  verified: "#0284c7",
  resolved: "#059669",
  rejected: "#dc2626",
};

function scoreBadgeStyle(score: number) {
  if (score >= 80) return "bg-red-600 text-white";
  if (score >= 45) return "bg-amber-500 text-white";
  return "bg-slate-200 text-slate-800";
}

export function AdminDashboard({
  adminId,
  stats,
  statsError,
  criticalReports,
  criticalError,
  users,
  usersError,
}: {
  adminId: string;
  stats: AdminStats;
  statsError: string | null;
  criticalReports: CriticalReportItem[];
  criticalError: string | null;
  users: ManagedUser[];
  usersError: string | null;
}) {
  const [tab, setTab] = useState<TabKey>("overview");

  const statusChartData = stats.by_status.map((item) => ({
    ...item,
    label: STATUS_LABELS[item.status as PostStatus] ?? item.status,
  }));

  return (
    <div className="flex flex-col gap-5">
      <div
        role="tablist"
        aria-label="Admin sections"
        className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white/75 p-1.5 backdrop-blur-md"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "overview"}
          onClick={() => setTab("overview")}
          className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors ${
            tab === "overview"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5" />
          Overview
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "critical"}
          onClick={() => setTab("critical")}
          className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors ${
            tab === "critical"
              ? "bg-red-600 text-white"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          }`}
        >
          <AlertTriangle className="h-3.5 w-3.5" />
          Critical Reports ({criticalReports.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "users"}
          onClick={() => setTab("users")}
          className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors ${
            tab === "users"
              ? "bg-slate-900 text-white"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          Users ({users.length})
        </button>
      </div>

      {tab === "overview" ? (
        <div className="flex flex-col gap-5">
          {statsError ? (
            <p
              role="alert"
              className="rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-sm text-amber-950"
            >
              {statsError}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-3xl border border-slate-200/80 bg-white/75 p-4 backdrop-blur-md">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Total Users</span>
                <Users className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {stats.total_users}
              </p>
            </div>
            <div className="rounded-3xl border border-slate-200/80 bg-white/75 p-4 backdrop-blur-md">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Total Reports</span>
                <FileText className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {stats.total_posts}
              </p>
            </div>
            <div className="rounded-3xl border border-red-200/80 bg-red-50/70 p-4 backdrop-blur-md">
              <div className="flex items-center justify-between text-xs font-medium text-red-700">
                <span>Critical Reports</span>
                <AlertTriangle className="h-4 w-4 text-red-500" />
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-red-700 tabular-nums">
                {stats.critical_posts}
              </p>
            </div>
            <div className="rounded-3xl border border-emerald-200/80 bg-emerald-50/70 p-4 backdrop-blur-md">
              <div className="flex items-center justify-between text-xs font-medium text-emerald-700">
                <span>Solved Reports</span>
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-emerald-700 tabular-nums">
                {stats.solved_posts}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <section className="rounded-3xl border border-slate-200/80 bg-white/75 p-5 shadow-sm shadow-slate-900/5 backdrop-blur-md">
              <h2 className="text-sm font-semibold text-slate-900">Reports by category</h2>
              <p className="mt-0.5 text-xs text-slate-500">Distribution across civic categories</p>
              <div className="mt-4 h-64 w-full">
                {stats.by_category.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stats.by_category} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="category" tick={{ fontSize: 12, fill: "#475569" }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#475569" }} />
                      <Tooltip />
                      <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                        {stats.by_category.map((entry, idx) => (
                          <Cell
                            key={entry.category}
                            fill={CATEGORY_COLORS[idx % CATEGORY_COLORS.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-slate-400">
                    No category data yet.
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-3xl border border-slate-200/80 bg-white/75 p-5 shadow-sm shadow-slate-900/5 backdrop-blur-md">
              <h2 className="text-sm font-semibold text-slate-900">Reports by status</h2>
              <p className="mt-0.5 text-xs text-slate-500">Workflow breakdown of all reports</p>
              <div className="mt-4 h-64 w-full">
                {statusChartData.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={statusChartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#475569" }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#475569" }} />
                      <Tooltip />
                      <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                        {statusChartData.map((entry) => (
                          <Cell
                            key={entry.status}
                            fill={STATUS_COLORS[entry.status] ?? "#0f172a"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-sm text-slate-400">
                    No status data yet.
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {tab === "critical" ? (
        <section className="rounded-3xl border border-slate-200/80 bg-white/75 p-4 shadow-sm shadow-slate-900/5 backdrop-blur-md sm:p-5">
          {criticalError ? (
            <p
              role="alert"
              className="mb-4 rounded-2xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-sm text-amber-950"
            >
              {criticalError}
            </p>
          ) : null}

          {criticalReports.length ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {criticalReports.map((report) => {
                const hasCoords =
                  typeof report.latitude === "number" && typeof report.longitude === "number";
                const directionsUrl = hasCoords
                  ? `https://www.google.com/maps/search/?api=1&query=${report.latitude},${report.longitude}`
                  : null;

                return (
                  <article
                    key={report.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white"
                  >
                    <div className="relative h-40 w-full bg-slate-100">
                      {report.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={report.imageUrl}
                          alt={report.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-slate-400">
                          No image attached
                        </div>
                      )}
                      <span
                        className={`absolute right-2.5 top-2.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${scoreBadgeStyle(report.criticalityScore)}`}
                      >
                        AI Score: {report.criticalityScore}/100
                      </span>
                    </div>

                    <div className="flex flex-1 flex-col gap-2 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/post/${report.id}`}
                          className="text-sm font-semibold text-slate-900 hover:underline"
                        >
                          {report.title}
                        </Link>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          {report.category}
                        </span>
                      </div>

                      <p className="text-xs text-slate-500">
                        {[report.area, report.city].filter(Boolean).join(", ") || "Unknown area"}
                        {hasCoords
                          ? ` · ${report.latitude?.toFixed(4)}, ${report.longitude?.toFixed(4)}`
                          : ""}
                      </p>

                      <div className="mt-auto flex items-center justify-between pt-2 text-xs">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                          <ThumbsUp className="h-3.5 w-3.5 text-[#059669]" />
                          {report.upvotesCount} upvotes
                        </span>

                        {directionsUrl ? (
                          <a
                            href={directionsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-3 py-1 font-semibold text-white hover:bg-slate-700"
                          >
                            <Navigation className="h-3 w-3" />
                            Directions
                          </a>
                        ) : null}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-slate-500">
              No critical reports escalated yet.
            </p>
          )}
        </section>
      ) : null}

      {tab === "users" ? (
        usersError ? (
          <p
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50/90 px-3.5 py-2.5 text-sm leading-6 text-[#DC2626]"
          >
            {usersError}
          </p>
        ) : (
          <section className="rounded-3xl border border-slate-200/80 bg-white/75 p-4 shadow-sm shadow-slate-900/5 backdrop-blur-md sm:p-5">
            <div className="mb-4 flex items-center gap-2 px-1">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white">
                <Users className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">People</h2>
                <p className="text-xs text-slate-500">
                  {users.length} {users.length === 1 ? "account" : "accounts"} found
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200/80">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-slate-200/80 bg-slate-50/80 text-xs uppercase tracking-[0.12em] text-slate-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Name</th>
                    <th className="px-4 py-3 font-semibold">Email</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                  </tr>
                </thead>
                <tbody>
                  {users.length ? (
                    users.map((user) => (
                      <tr
                        key={user.id}
                        className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/60"
                      >
                        <td className="px-4 py-3 font-medium text-slate-800">
                          {user.fullName || "—"}
                        </td>
                        <td className="px-4 py-3 text-slate-600">{user.email || "—"}</td>
                        <td className="px-4 py-3">
                          <RoleForm
                            userId={user.id}
                            role={user.role}
                            isSelf={user.id === adminId}
                          />
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="px-4 py-8 text-center text-sm text-slate-500">
                        No accounts to show yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )
      ) : null}
    </div>
  );
}
