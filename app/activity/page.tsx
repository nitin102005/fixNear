import { Suspense } from "react";
import Link from "next/link";
import { Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import {
  Activity,
  CheckCircle2,
  MessageCircle,
  ShieldCheck,
  ThumbsUp,
  Wrench,
  XCircle,
} from "lucide-react";
import { SubpageShell } from "@/components/app/subpage-shell";
import { requireAccount } from "@/lib/auth/session";
import { listRecentEvents } from "@/lib/data/reports";
import type { ActivityType } from "@/lib/data/posts";

/* ------------------------------------------------------------------ */
/* Design tokens — identical to DashboardClient                        */
/* ------------------------------------------------------------------ */

const displayFont = Space_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-fn-display",
});

const bodyFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-fn-body",
});

const INK = "#0C0C0D";

const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.1 -.35'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

/* ------------------------------------------------------------------ */
/* Event meta — matte monochrome, no green                             */
/* ------------------------------------------------------------------ */

const EVENT_META: Record<
  ActivityType,
  { title: string; icon: typeof ShieldCheck; tone: string }
> = {
  created: {
    title: "New report",
    icon: Activity,
    tone: "bg-[#E8E7E3] text-zinc-700",
  },
  upvoted: {
    title: "Upvoted a report",
    icon: ThumbsUp,
    tone: "bg-[#E8E7E3] text-zinc-700",
  },
  confirmed: {
    title: "Marked as seen",
    icon: ShieldCheck,
    tone: "bg-[#E8E7E3] text-zinc-700",
  },
  commented: {
    title: "New comment",
    icon: MessageCircle,
    tone: "bg-[#E8E7E3] text-zinc-700",
  },
  verified: {
    title: "Community verified",
    icon: ShieldCheck,
    tone: "bg-[#0C0C0D] text-white",
  },
  status_changed: {
    title: "Status updated",
    icon: Wrench,
    tone: "bg-[#0C0C0D] text-white",
  },
  resolved: {
    title: "Marked as fixed",
    icon: CheckCircle2,
    tone: "bg-[#0C0C0D] text-white",
  },
  rejected: {
    title: "Report rejected",
    icon: XCircle,
    tone: "bg-red-50 text-[#DC2626]",
  },
};

/* ------------------------------------------------------------------ */
/* Screen                                                              */
/* ------------------------------------------------------------------ */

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
          className="rounded-2xl border border-amber-900/10 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950"
        >
          {error}
        </p>
      ) : events.length ? (
        <div className="relative overflow-hidden rounded-[2rem] border border-black/[0.07] bg-white/70 backdrop-blur-sm">
          {/* top sheen hairline */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-black/10 to-transparent"
          />

          {/* header row */}
          <div className="flex items-center justify-between border-b border-black/[0.07] px-5 py-4">
            <div>
              <h2 className="fn-display text-sm font-semibold tracking-[-0.02em] text-[#0C0C0D]">
                Recent activity
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                {events.length} {events.length === 1 ? "update" : "updates"}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-black/[0.08] bg-white/80 px-2.5 py-1 text-[11px] font-semibold text-zinc-600">
              <span className="relative flex h-1.5 w-1.5">
                <span className="fn-ping absolute inset-0 rounded-full bg-[#0C0C0D]" />
                <span className="relative h-1.5 w-1.5 rounded-full bg-[#0C0C0D]" />
              </span>
              Live
            </span>
          </div>

          <ol className="divide-y divide-black/[0.06]">
            {events.map((item) => {
              const meta = EVENT_META[item.type] ?? EVENT_META.created;
              const Icon = meta.icon;
              return (
                <li key={item.id}>
                  <Link
                    href={`/post/${item.reportId}`}
                    className="group flex gap-3.5 px-5 py-4 transition-colors hover:bg-black/[0.02]"
                  >
                    <span
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ring-black/[0.04] ${meta.tone}`}
                    >
                      <Icon className="h-4 w-4" strokeWidth={2.25} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-sm font-semibold tracking-[-0.01em] text-[#0C0C0D]">
                          {meta.title}
                          <span className="font-normal text-zinc-500">
                            {" "}
                            · {item.reportTitle}
                          </span>
                        </p>
                        <span className="shrink-0 text-[11px] font-medium tabular-nums text-zinc-400">
                          {item.timeAgo}
                        </span>
                      </div>
                      <p className="mt-1 text-sm leading-6 text-zinc-600">
                        {item.actorName}{" "}
                        <span className="text-zinc-400">@{item.actorUsername}</span>
                        {item.detail ? ` — ${item.detail}` : ""}
                      </p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      ) : (
        <div className="relative overflow-hidden rounded-[2rem] border border-black/[0.07] bg-white/70 px-6 py-14 text-center backdrop-blur-sm">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-black/10 to-transparent"
          />
          <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8E7E3] text-zinc-600 ring-1 ring-inset ring-black/[0.04]">
            <Activity className="h-6 w-6" strokeWidth={2.25} />
          </span>
          <h2 className="fn-display mt-5 text-xl font-semibold tracking-[-0.03em] text-[#0C0C0D]">
            No activity yet
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-zinc-600">
            Reports, confirmations, comments, and fixes from your community will show up here.
          </p>
          <div className="mt-6">
            <Link
              href="/report"
              className="inline-flex h-11 items-center justify-center rounded-full bg-[#0C0C0D] px-6 text-sm font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/20"
            >
              Report an issue
            </Link>
          </div>
        </div>
      )}
    </SubpageShell>
  );
}

/* ------------------------------------------------------------------ */
/* Ambient shell wrapper (matches dashboard atmosphere)                */
/* ------------------------------------------------------------------ */

function ActivityAtmosphere({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`${displayFont.variable} ${bodyFont.variable} relative min-h-dvh bg-[#F4F3F0] text-[#0C0C0D] antialiased selection:bg-[#0C0C0D] selection:text-white`}
      style={{ fontFamily: "var(--font-fn-body), ui-sans-serif, system-ui, sans-serif" }}
    >
      <style>{`
        .fn-display { font-family: var(--font-fn-display), var(--font-fn-body), ui-sans-serif, system-ui, sans-serif; }
        @keyframes fn-ping { 0% { transform: scale(1); opacity: .55; } 80%,100% { transform: scale(2.6); opacity: 0; } }
        .fn-ping { animation: fn-ping 2s cubic-bezier(0,0,.2,1) infinite; }
        @media (prefers-reduced-motion: reduce) { .fn-ping { animation: none; } }
      `}</style>

      {/* matte atmosphere — same as dashboard */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            "radial-gradient(60rem 28rem at 50% -8%, #FFFFFF 0%, rgba(255,255,255,0) 70%), radial-gradient(34rem 22rem at 100% 40%, rgba(12,12,13,0.05) 0%, rgba(12,12,13,0) 70%)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.07]"
        style={{ backgroundImage: GRAIN }}
      />

      <div className="relative z-10">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function ActivityPage() {
  return (
    <ActivityAtmosphere>
      <Suspense
        fallback={
          <main className="flex min-h-screen items-center justify-center px-4">
            <p className="rounded-full border border-black/[0.08] bg-white/80 px-4 py-2 text-sm text-zinc-500 backdrop-blur-sm">
              Loading activity…
            </p>
          </main>
        }
      >
        <ActivityScreen />
      </Suspense>
    </ActivityAtmosphere>
  );
}