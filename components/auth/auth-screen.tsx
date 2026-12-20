import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { Brand } from "@/components/app/brand";

export type AuthStep = {
  label: string;
  state: "done" | "active" | "upcoming";
};

export function AuthScreen({
  title,
  description,
  steps,
  children,
}: {
  title: string;
  description: string;
  steps?: AuthStep[];
  children: ReactNode;
}) {
  return (
    <main className="relative flex min-h-dvh flex-1 items-center justify-center overflow-hidden px-4 py-8 sm:px-6 sm:py-10">
      <div aria-hidden className="pointer-events-none absolute -left-24 top-10 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -right-20 bottom-10 h-72 w-72 rounded-full bg-slate-500/10 blur-3xl" />

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-slate-200/80 bg-white/80 p-6 shadow-xl shadow-slate-900/5 backdrop-blur-md sm:p-8">
        <div className="flex justify-center">
          <Brand href="/" />
        </div>

        {steps?.length ? (
          <ol className="mt-6 flex items-center gap-2" aria-label="Sign-in progress">
            {steps.map((step, index) => (
              <li
                key={step.label}
                aria-current={step.state === "active" ? "step" : undefined}
                className="flex min-w-0 flex-1 items-center gap-2"
              >
                <span
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
                    step.state === "done"
                      ? "bg-[#059669] text-white"
                      : step.state === "active"
                        ? "bg-[#1E293B] text-white"
                        : "border border-slate-200 bg-white text-slate-400"
                  }`}
                >
                  {step.state === "done" ? <Check className="h-3.5 w-3.5" /> : index + 1}
                </span>
                <span
                  className={`truncate text-[11px] font-medium ${
                    step.state === "upcoming" ? "text-slate-400" : "text-slate-700"
                  }`}
                >
                  {step.label}
                </span>
                {index < steps.length - 1 ? (
                  <span
                    className={`h-px flex-1 ${
                      step.state === "done" ? "bg-[#059669]" : "bg-slate-200"
                    }`}
                    aria-hidden
                  />
                ) : null}
              </li>
            ))}
          </ol>
        ) : null}

        <div className="mt-6 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
        </div>

        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}

export function AuthScreenFallback() {
  return (
    <main className="flex min-h-screen flex-1 items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white/75 p-6 shadow-xl shadow-slate-900/5 backdrop-blur-md sm:p-8">
        <div className="mx-auto h-10 w-10 animate-pulse rounded-2xl bg-slate-200" />
        <div className="mx-auto mt-5 h-5 w-36 animate-pulse rounded-full bg-slate-200" />
        <div className="mx-auto mt-3 h-4 w-56 animate-pulse rounded-full bg-slate-100" />
        <div className="mt-8 h-11 w-full animate-pulse rounded-full bg-slate-100" />
      </div>
    </main>
  );
}
