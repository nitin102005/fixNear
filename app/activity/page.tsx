import { Suspense } from "react";
import Link from "next/link";
import { Activity, CheckCircle2, MessageCircle, ShieldCheck, ThumbsUp, Wrench, XCircle } from "lucide-react";
import { SubpageShell } from "@/components/app/subpage-shell";
import { requireAccount } from "@/lib/auth/session";
import { listRecentEvents } from "@/lib/data/reports";
import type { ActivityType } from "@/lib/data/posts";

const EVENT_META: Record<
  ActivityType,
  { title: string; icon: typeof ShieldCheck; tone: string }
> = {
  created: { title: "New report", icon: Activity, tone: "bg-slate-100 text-slate-600" },
  upvoted: { title: "Upvoted a report", icon: ThumbsUp, tone: "bg-emerald-50 text-[#059669]" },
  confirmed: { title: "Marked as seen", icon: ShieldCheck, tone: "bg-emerald-50 text-[#059669]" },
  commented: { title: "New comment", icon: MessageCircle, tone: "bg-slate-100 text-slate-600" },
  verified: { title: "Community verified", icon: ShieldCheck, tone: "bg-emerald-50 text-[#059669]" },
  status_changed: { title: "Status updated", icon: Wrench, tone: "bg-[#1E293B] text-white" },
  resolved: { title: "Marked as fixed", icon: CheckCircle2, tone: "bg-emerald-50 text-[#059669]" },
  rejected: { title: "Report rejected", icon: XCircle, tone: "bg-red-50 text-[#DC2626]" },
};

async function ActivityScreen() {
  const account = await requireAccount("/activity");
  const { events, error } = await listRecentEvents(50);

  return (
    <SubpageShell
      account={account}
      title="Activity"
      description="Live updates from reports in your community."
    >
      {error ? (
        <p
          role="alert"
          className="rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm leading-6 text-amber-950"
        >
          {error}
        </p>
      ) : events.length ? (
        <div className="rounded-3xl border border-slate-200/80 bg-white/75 p-4 shadow-sm shadow-slate-900/5 backdrop-blur-md sm:p-5">
          <ol className="flex flex-col gap-3">
            {events.map((item) => {
              const meta = EVENT_META[item.type] ?? EVENT_META.created;
              const Icon = meta.icon;
              return (
                <li key={item.id}>
                  <Link
                    href={`/post/${item.reportId}`}
                    className="flex gap-3 rounded-2xl border border-slate-200/70 bg-slate-50/60 p-3.5 transition-colors hover:bg-white"
                  >
                    <span
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${meta.tone}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900">
                        {meta.title}
                        <span className="font-normal text-slate-500"> · {item.reportTitle}</span>
                      </p>
                      <p className="mt-1 text-sm leading-6 text-slate-600">
                        {item.actorName} (@{item.actorUsername}){item.detail ? ` — ${item.detail}` : ""}
                      </p>
                      <p className="mt-1.5 text-[11px] font-medium text-slate-400">
                        {item.timeAgo}
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200/80 bg-white/75 p-8 text-center backdrop-blur-md">
          <h2 className="text-base font-semibold text-slate-900">No activity yet</h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm leading-6 text-slate-600">
            Reports, confirmations, comments, and fixes from your community will show up here.
          </p>
          <Link
            href="/report"
            className="mt-5 inline-flex h-10 items-center justify-center rounded-full bg-[#1E293B] px-5 text-sm font-semibold text-white transition-colors hover:bg-slate-700"
          >
            Report an issue
          </Link>
        </div>
      )}
    </SubpageShell>
  );
}

export default function ActivityPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center px-4">
          <p className="rounded-full border border-slate-200 bg-white/75 px-4 py-2 text-sm text-slate-500 backdrop-blur-md">
            Loading activity…
          </p>
        </main>
      }
    >
      <ActivityScreen />
    </Suspense>
  );
}
