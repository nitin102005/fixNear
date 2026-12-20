import { Suspense } from "react";
import { ProfileForm } from "@/components/auth/profile-form";
import { SubpageShell } from "@/components/app/subpage-shell";
import { requireAccount } from "@/lib/auth/session";

async function ProfileScreen() {
  const account = await requireAccount("/dashboard/profile");

  return (
    <SubpageShell
      account={account}
      title="Your profile"
      description="The form saves your name. Email and role are shown for reference and are not editable here."
    >
      <div className="flex flex-col gap-4">
        {account.profileWarning ? (
          <p className="rounded-2xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-sm leading-6 text-amber-950">
            {account.profileWarning}
          </p>
        ) : null}
        <div className="rounded-3xl border border-slate-200/80 bg-white/75 p-5 shadow-sm shadow-slate-900/5 backdrop-blur-md sm:p-6">
          <ProfileForm fullName={account.fullName} email={account.email} role={account.role} />
        </div>
      </div>
    </SubpageShell>
  );
}

export default function ProfilePage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center px-4">
          <p className="rounded-full border border-slate-200 bg-white/75 px-4 py-2 text-sm text-slate-500 backdrop-blur-md">
            Loading your profile…
          </p>
        </main>
      }
    >
      <ProfileScreen />
    </Suspense>
  );
}
