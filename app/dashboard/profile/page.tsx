import { Suspense } from "react";
import { Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import { Mail, ShieldCheck, UserRound } from "lucide-react";
import { ProfileForm } from "@/components/auth/profile-form";
import { SubpageShell } from "@/components/app/subpage-shell";
import { requireAccount } from "@/lib/auth/session";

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

const GRAIN = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.1 -.35'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`;

function initials(source: string) {
  return (
    source
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "U"
  );
}

/* ------------------------------------------------------------------ */
/* Screen                                                              */
/* ------------------------------------------------------------------ */

async function ProfileScreen() {
  const account = await requireAccount("/dashboard/profile");
  const avatar = initials(account.fullName || account.email || "U");

  return (
    <SubpageShell
      account={account}
      title="Your profile"
      description="The form saves your name. Email and role are shown for reference and are not editable here."
    >
      <div className="flex flex-col gap-4">
        {account.profileWarning ? (
          <p className="rounded-2xl border border-amber-900/10 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
            {account.profileWarning}
          </p>
        ) : null}

        {/* identity strip */}
        <div className="relative overflow-hidden rounded-[2rem] border border-black/[0.07] bg-white/70 p-5 backdrop-blur-sm sm:p-6">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-black/10 to-transparent"
          />
          <div className="flex items-center gap-4">
            <span className="fn-display inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0C0C0D] text-base font-semibold tracking-wide text-white ring-1 ring-inset ring-black/[0.04]">
              {avatar}
            </span>
            <div className="min-w-0">
              <p className="fn-display truncate text-lg font-semibold tracking-[-0.03em] text-[#0C0C0D]">
                {account.fullName || "Unnamed account"}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600">
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-zinc-400" strokeWidth={2.25} />
                  <span className="truncate">{account.email}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-zinc-400" strokeWidth={2.25} />
                  <span className="capitalize">{account.role}</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* form card */}
        <div className="relative overflow-hidden rounded-[2rem] border border-black/[0.07] bg-white/70 p-5 backdrop-blur-sm sm:p-6">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-black/10 to-transparent"
          />
          <div className="mb-4 flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8E7E3] text-zinc-700 ring-1 ring-inset ring-black/[0.04]">
              <UserRound className="h-4 w-4" strokeWidth={2.25} />
            </span>
            <div>
              <h2 className="fn-display text-sm font-semibold tracking-[-0.02em] text-[#0C0C0D]">
                Profile details
              </h2>
              <p className="text-xs text-zinc-500">Update the name shown on your reports and comments.</p>
            </div>
          </div>
          <ProfileForm
            fullName={account.fullName}
            email={account.email}
            role={account.role}
          />
        </div>
      </div>
    </SubpageShell>
  );
}

/* ------------------------------------------------------------------ */
/* Ambient shell wrapper (matches dashboard atmosphere)                */
/* ------------------------------------------------------------------ */

function ProfileAtmosphere({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`${displayFont.variable} ${bodyFont.variable} relative min-h-dvh bg-[#F4F3F0] text-[#0C0C0D] antialiased selection:bg-[#0C0C0D] selection:text-white`}
      style={{ fontFamily: "var(--font-fn-body), ui-sans-serif, system-ui, sans-serif" }}
    >
      <style>{`
        .fn-display { font-family: var(--font-fn-display), var(--font-fn-body), ui-sans-serif, system-ui, sans-serif; }
      `}</style>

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

export default function ProfilePage() {
  return (
    <ProfileAtmosphere>
      <Suspense
        fallback={
          <main className="flex min-h-screen items-center justify-center px-4">
            <p className="rounded-full border border-black/[0.08] bg-white/80 px-4 py-2 text-sm text-zinc-500 backdrop-blur-sm">
              Loading your profile…
            </p>
          </main>
        }
      >
        <ProfileScreen />
      </Suspense>
    </ProfileAtmosphere>
  );
}