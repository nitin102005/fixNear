import { Suspense } from "react";
import { ProfileForm } from "@/components/auth/profile-form";
import { requireAccount } from "@/lib/auth/session";

async function ProfileScreen() {
  const account = await requireAccount("/dashboard/profile");

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-12">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight">Your profile</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          The form saves your name. Email and role are shown for reference and are not editable here.
        </p>
      </div>
      {account.profileWarning ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
          {account.profileWarning}
        </p>
      ) : null}
      <ProfileForm fullName={account.fullName} email={account.email} role={account.role} />
    </main>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<p className="px-6 py-12 text-sm text-zinc-500">Loading your profile…</p>}>
      <ProfileScreen />
    </Suspense>
  );
}
