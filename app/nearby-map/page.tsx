import { Suspense } from "react";
import { SubpageShell } from "@/components/app/subpage-shell";
import { NearbyMapExplorer } from "@/components/map/nearby-map-explorer";
import { requireAccount } from "@/lib/auth/session";
import { listReports } from "@/lib/data/reports";

async function NearbyMapScreen() {
  const account = await requireAccount("/nearby-map");
  const { posts, error } = await listReports();

  return (
    <SubpageShell
      account={account}
      title="Nearby map"
      description="Explore open and resolved civic issues on a live map around your exact location."
    >
      <NearbyMapExplorer posts={posts} error={error} />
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
