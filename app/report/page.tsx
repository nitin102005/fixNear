import { Suspense } from "react";
import { ReportForm } from "@/components/app/report-form";
import { SubpageShell } from "@/components/app/subpage-shell";
import { requireAccount } from "@/lib/auth/session";

async function ReportScreen() {
  const account = await requireAccount("/report");

  return (
    <SubpageShell
      account={account}
      title="Report an issue"
      description="Add a photo and a few details so neighbours can verify the civic issue quickly."
    >
      <ReportForm />
    </SubpageShell>
  );
}

export default function ReportPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center px-4">
          <p className="rounded-full border border-slate-200 bg-white/75 px-4 py-2 text-sm text-slate-500 backdrop-blur-md">
            Loading report form…
          </p>
        </main>
      }
    >
      <ReportScreen />
    </Suspense>
  );
}
