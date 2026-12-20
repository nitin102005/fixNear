"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Brand } from "@/components/app/brand";

export default function ErrorPage({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="relative flex min-h-dvh flex-1 items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-24 top-10 h-64 w-64 rounded-full bg-red-500/8 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-20 bottom-10 h-72 w-72 rounded-full bg-slate-500/10 blur-3xl"
      />

      <div className="relative z-10 w-full max-w-md rounded-3xl border border-slate-200/80 bg-white/80 p-6 text-center shadow-xl shadow-slate-900/5 backdrop-blur-md sm:p-8">
        <div className="flex justify-center">
          <Brand href="/" />
        </div>

        <span className="mx-auto mt-6 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-[#DC2626]">
          <AlertTriangle className="h-7 w-7" />
        </span>

        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-slate-900">
          Something went wrong
        </h1>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-600">
          We could not load this part of FixNear. Check your connection and try again — your
          account and reports are safe.
        </p>

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => retry()}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#1E293B] px-5 text-sm font-semibold text-white transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-900/20"
          >
            <RotateCcw className="h-4 w-4" />
            Try again
          </button>
          <Link
            href="/dashboard"
            className="inline-flex h-11 items-center justify-center rounded-full border border-slate-200 bg-white/85 px-5 text-sm font-semibold text-slate-700 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20"
          >
            Back to dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
