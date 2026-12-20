import { Suspense } from "react";
import Link from "next/link";
import { MapPin, Navigation } from "lucide-react";
import { SubpageShell } from "@/components/app/subpage-shell";
import { requireAccount } from "@/lib/auth/session";
import { POSTS } from "@/lib/data/posts";

const PIN_POSITIONS = [
  { top: "28%", left: "22%" },
  { top: "42%", left: "63%" },
  { top: "62%", left: "38%" },
  { top: "68%", left: "72%" },
  { top: "20%", left: "52%" },
];

async function NearbyMapScreen() {
  const account = await requireAccount("/nearby-map");

  return (
    <SubpageShell
      account={account}
      title="Nearby map"
      description="A quick geographic view of open and resolved civic issues around your area."
    >
      <div className="flex flex-col gap-5">
        <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-slate-200/80 bg-slate-100/80 shadow-sm shadow-slate-900/5">
          <div
            className="absolute inset-0 opacity-60"
            style={{
              backgroundImage:
                "linear-gradient(rgba(148,163,184,0.28) 1px, transparent 1px), linear-gradient(90deg, rgba(148,163,184,0.28) 1px, transparent 1px)",
              backgroundSize: "34px 34px",
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-50/40 via-transparent to-slate-200/50" />

          {POSTS.slice(0, PIN_POSITIONS.length).map((post, index) => (
            <Link
              key={post.id}
              href={`/post/${post.id}`}
              style={PIN_POSITIONS[index]}
              className="absolute -translate-x-1/2 -translate-y-full"
              aria-label={post.title}
            >
              <span
                className={`inline-flex h-9 w-9 items-center justify-center rounded-full border-2 border-white text-white shadow-lg ${
                  post.status === "resolved"
                    ? "bg-[#059669]"
                    : post.urgent
                      ? "bg-[#DC2626]"
                      : "bg-[#1E293B]"
                }`}
              >
                <MapPin className="h-4 w-4" />
              </span>
            </Link>
          ))}

          <div className="absolute bottom-4 left-4 rounded-full border border-slate-200/80 bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-600 backdrop-blur-md">
            Map preview · tap a pin to open the report
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {POSTS.slice(0, 4).map((post) => (
            <Link
              key={post.id}
              href={`/post/${post.id}`}
              className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/75 px-4 py-3 shadow-sm shadow-slate-900/5 backdrop-blur-md transition-colors hover:bg-white"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-slate-900">{post.title}</p>
                <p className="mt-0.5 truncate text-xs text-slate-500">
                  {post.location.name} · {post.location.distanceKm.toFixed(1)} km
                </p>
              </div>
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-50 text-[#059669]">
                <Navigation className="h-4 w-4" />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </SubpageShell>
  );
}

export default function NearbyMapPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center px-4">
          <p className="rounded-full border border-slate-200 bg-white/75 px-4 py-2 text-sm text-slate-500 backdrop-blur-md">
            Loading nearby map…
          </p>
        </main>
      }
    >
      <NearbyMapScreen />
    </Suspense>
  );
}
