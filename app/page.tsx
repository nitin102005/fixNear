import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  MapPinCheck,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Brand } from "@/components/app/brand";
import { getAuthUser } from "@/lib/auth/session";

const STEPS = [
  {
    title: "Report with Photo",
    description: "Snap the civic issue, drop a pin, and post it in seconds.",
    icon: Camera,
  },
  {
    title: "Community & AI Verify",
    description: "Neighbours confirm the issue while AI checks details and duplicates.",
    icon: Sparkles,
  },
  {
    title: "Track Fix",
    description: "Follow updates from open to verified and finally resolved.",
    icon: CheckCircle2,
  },
];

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

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute -left-28 top-16 h-72 w-72 rounded-full bg-emerald-500/10 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -right-20 bottom-8 h-80 w-80 rounded-full bg-slate-500/10 blur-3xl" />

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-6 sm:px-8">
        <Brand href="/" />
        <span className="hidden items-center gap-2 rounded-full border border-emerald-200/70 bg-emerald-50/80 px-3.5 py-1.5 text-xs font-medium text-emerald-800 sm:inline-flex">
          <MapPinCheck className="h-3.5 w-3.5" />
          Community-powered civic care
        </span>
      </header>

      <section className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-5 pb-10 pt-8 text-center sm:px-8 sm:pt-12">
        <span className="inline-flex items-center gap-2 rounded-full border border-slate-200/80 bg-white/75 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 text-[#059669]" />
          FixNear
        </span>

        <h1 className="mt-6 max-w-3xl text-4xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-5xl md:text-6xl">
          Report local civic issues.
          <span className="block text-slate-600">Verify together.</span>
          <span className="block text-[#059669]">Track resolution.</span>
        </h1>

        <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
          One shared map for potholes, garbage, water leaks, and streetlights — built with your
          neighbours to get fixes done faster.
        </p>

        <div className="mt-8 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
          <Link
            href="/signup"
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#1E293B] px-7 text-sm font-semibold text-white shadow-lg shadow-slate-900/15 transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-900/20 sm:w-auto"
          >
            Create an Account
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/login"
            className="inline-flex h-12 w-full items-center justify-center rounded-full border border-slate-200 bg-white/75 px-7 text-sm font-semibold text-slate-800 backdrop-blur-md transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20 sm:w-auto"
          >
            Login
          </Link>
        </div>

        <div className="mt-14 grid w-full grid-cols-1 gap-4 text-left sm:mt-16 md:grid-cols-3 md:gap-5">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            return (
              <div
                key={step.title}
                className="relative rounded-3xl border border-slate-200/80 bg-white/75 p-5 shadow-sm shadow-slate-900/5 backdrop-blur-md"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 text-white">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="text-xs font-semibold text-slate-400">0{index + 1}</span>
                </div>
                <h2 className="mt-4 text-base font-semibold text-slate-900">{step.title}</h2>
                <p className="mt-1.5 text-sm leading-6 text-slate-600">{step.description}</p>
                {index === 1 ? (
                  <ShieldCheck className="absolute -bottom-2 right-5 hidden h-5 w-5 text-[#059669] md:block" />
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      <footer className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-6 text-center text-xs text-slate-400 sm:px-8">
        Built for safer, cleaner neighbourhoods.
      </footer>
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<LandingFallback />}>
      <LandingContent />
    </Suspense>
  );
}
