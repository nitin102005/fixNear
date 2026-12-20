"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  LoaderCircle,
  LocateFixed,
  MapPin,
} from "lucide-react";
import { Brand } from "@/components/app/brand";
import { CityPicker } from "@/components/dashboard/city-picker";
import type { CityLocation } from "@/lib/data/locations";

export type GatePhase = "checking" | "prompt" | "locating" | "denied";

export function LocationGate({
  phase,
  error,
  onAllow,
  onManual,
}: {
  phase: GatePhase;
  error: string;
  onAllow: () => void;
  onManual: (location: CityLocation) => void;
}) {
  const [showManual, setShowManual] = useState(false);
  const manualVisible = showManual || phase === "denied";
  const busy = phase === "locating" || phase === "checking";

  return (
    <main className="fixed inset-0 z-50 flex justify-center overflow-y-auto bg-[#F8FAFC]/85 px-4 py-6 backdrop-blur-md sm:py-10">
      <div aria-hidden className="pointer-events-none fixed -left-20 top-10 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />
      <div aria-hidden className="pointer-events-none fixed -right-16 bottom-10 h-72 w-72 rounded-full bg-slate-500/10 blur-3xl" />

      <div className="relative z-10 my-auto w-full max-w-lg rounded-3xl border border-slate-200/80 bg-white/85 p-6 shadow-2xl shadow-slate-900/10 backdrop-blur-md sm:p-8">
        <div className="flex justify-center">
          <Brand href="/" />
        </div>

        {phase === "checking" ? (
          <div className="mt-8 flex flex-col items-center text-center">
            <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-white">
              <LoaderCircle className="h-7 w-7 animate-spin" />
            </span>
            <h1 className="mt-4 text-xl font-semibold tracking-tight text-slate-900">
              Checking location access
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              We are getting your civic feed ready. This only takes a moment.
            </p>
          </div>
        ) : (
          <>
            <div className="mt-7 flex flex-col items-center text-center" aria-live="polite">
              <span
                className={`inline-flex h-14 w-14 items-center justify-center rounded-2xl text-white ${
                  phase === "denied" ? "bg-[#DC2626]" : "bg-[#059669]"
                }`}
              >
                {phase === "denied" ? (
                  <AlertTriangle className="h-7 w-7" />
                ) : (
                  <LocateFixed className="h-7 w-7" />
                )}
              </span>
              <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
                {phase === "denied"
                  ? "Location access is blocked"
                  : "See what is happening near you"}
              </h1>
              <p className="mt-2 max-w-sm text-sm leading-6 text-slate-600">
                {phase === "denied"
                  ? "Allow location from your browser settings, try again, or continue with a city you choose manually."
                  : "FixNear uses your location to show nearby civic issues and attach accurate locations when you report a problem."}
              </p>
              {phase !== "denied" ? (
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Your location is only used on this device to personalise your feed.
                </p>
              ) : null}
            </div>

            {phase !== "denied" ? (
              <ul className="mt-5 grid grid-cols-1 gap-2 text-sm text-slate-600 sm:grid-cols-2">
                <li className="flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5">
                  <MapPin className="h-4 w-4 shrink-0 text-[#059669]" />
                  Nearby civic issues
                </li>
                <li className="flex items-center gap-2 rounded-2xl border border-slate-200/80 bg-slate-50/70 px-3 py-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#059669]" />
                  Accurate reporting
                </li>
              </ul>
            ) : null}

            {error ? (
              <p
                role="alert"
                className="mt-5 rounded-2xl border border-red-200 bg-red-50/90 px-3.5 py-2.5 text-sm leading-6 text-[#DC2626]"
              >
                {error}
              </p>
            ) : null}

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onAllow}
                disabled={busy}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#1E293B] px-5 text-sm font-semibold text-white transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-900/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {phase === "locating" ? (
                  <>
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                    Detecting location…
                  </>
                ) : (
                  <>
                    <LocateFixed className="h-4 w-4" />
                    {phase === "denied" ? "Try Again" : "Allow Location"}
                  </>
                )}
              </button>

              {!manualVisible ? (
                <button
                  type="button"
                  onClick={() => setShowManual(true)}
                  className="inline-flex h-11 w-full items-center justify-center rounded-full border border-slate-200 bg-white/80 px-5 text-sm font-medium text-slate-700 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20"
                >
                  Choose city manually
                </button>
              ) : null}
            </div>

            {manualVisible ? (
              <div className="mt-6 border-t border-slate-200/80 pt-5">
                <p className="mb-3 text-sm font-medium text-slate-700">
                  Or choose your state and city manually
                </p>
                <CityPicker
                  onConfirm={onManual}
                  onCancel={
                    phase === "denied" ? undefined : () => setShowManual(false)
                  }
                  confirmLabel="Continue with city"
                />
              </div>
            ) : null}
          </>
        )}
      </div>
    </main>
  );
}
