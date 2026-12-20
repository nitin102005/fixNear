import { Suspense } from "react";
import { Activity, CheckCircle2, MessageCircle, ShieldCheck } from "lucide-react";
import { SubpageShell } from "@/components/app/subpage-shell";
import { requireAccount } from "@/lib/auth/session";

const ITEMS = [
  {
    title: "Your report was verified",
    detail: "3 neighbours confirmed the pothole near 100 Ft Road signal.",
    time: "12m ago",
    icon: ShieldCheck,
    tone: "bg-emerald-50 text-[#059669]",
  },
  {
    title: "Status updated to In Progress",
    detail: "A repair crew has been assigned to the garbage overflow report.",
    time: "1h ago",
    icon: Activity,
    tone: "bg-[#1E293B] text-white",
  },
  {
    title: "New comment on a nearby issue",
    detail: "Priya asked if the water leak on 12th Main is still active.",
    time: "3h ago",
    icon: MessageCircle,
    tone: "bg-slate-100 text-slate-600",
  },
  {
    title: "Footpath slab marked as resolved",
    detail: "The broken slab near Indiranagar Metro has been repaired.",
    time: "Yesterday",
    icon: CheckCircle2,
    tone: "bg-emerald-50 text-[#059669]",
  },
];

async function ActivityScreen() {
  const account = await requireAccount("/activity");

  return (
    <SubpageShell
      account={account}
      title="Activity"
      description="Updates on your reports and civic issues you follow."
    >
      <div className="rounded-3xl border border-slate-200/80 bg-white/75 p-4 shadow-sm shadow-slate-900/5 backdrop-blur-md sm:p-5">
        <ol className="flex flex-col gap-3">
          {ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <li
                key={item.title}
                className="flex gap-3 rounded-2xl border border-slate-200/70 bg-slate-50/60 p-3.5"
              >
                <span
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.tone}`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{item.detail}</p>
                  <p className="mt-1.5 text-[11px] font-medium text-slate-400">{item.time}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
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
