import { Suspense } from "react";
import { redirect } from "next/navigation";
import FixNearLanding from "@/components/landing/fixnear-landing";
import { getAuthUser } from "@/lib/auth/session";

function LandingFallback() {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <div className="h-40 w-full max-w-2xl animate-pulse rounded-3xl border border-slate-200/70 bg-white/60" />
    </main>
  );
}

async function LandingContent() {
  const user = await getAuthUser();
  if (user) redirect("/dashboard");

  return <FixNearLanding />;
}

export default function Home() {
  return (
    <Suspense fallback={<LandingFallback />}>
      <LandingContent />
    </Suspense>
  );
}
