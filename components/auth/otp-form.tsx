"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";
import { sendOtpCode, verifyOtpCode } from "@/app/actions/auth";
import { FieldError, FormFeedback } from "@/components/auth/form-feedback";
import { SubmitButton } from "@/components/auth/submit-button";
import { idleAuthState, type AuthFormState } from "@/lib/auth/schemas";

export function OtpVerifyForm({ email }: { email: string }) {
  const [state, action, isVerifying] = useActionState(verifyOtpCode, idleAuthState);
  const [resendState, setResendState] = useState<AuthFormState>(idleAuthState);
  const [cooldown, setCooldown] = useState(60);
  const [isResending, startResend] = useTransition();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => {
      setCooldown((remaining) => Math.max(0, remaining - 1));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  function handleResend() {
    if (cooldown > 0 || isResending || isVerifying) return;

    const formData = new FormData();
    formData.set("email", email);

    startResend(async () => {
      const result = await sendOtpCode(idleAuthState, formData);
      setResendState(result);
      if (result.status === "success") {
        setCooldown(60);
      }
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-2.5 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-3 text-sm text-slate-600">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#059669] shadow-sm">
          <Mail className="h-4 w-4" />
        </span>
        <span className="min-w-0">
          Code sent to{" "}
          <span className="break-all font-semibold text-slate-900">{email}</span>
        </span>
      </div>

      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="email" value={email} />
        <FormFeedback state={state} />
        {resendState.message ? <FormFeedback state={resendState} /> : null}
        <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
          One-time code
          <input
            className="w-full rounded-2xl border border-slate-200 bg-white/85 px-4 py-3 text-center text-xl font-semibold tracking-[0.35em] text-slate-900 outline-none ring-emerald-500/25 transition placeholder:text-slate-300 focus:border-emerald-500 focus:ring-4"
            name="token"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6,10}"
            maxLength={10}
            placeholder="123456"
            autoFocus
            required
          />
          <FieldError messages={state.fieldErrors?.token} />
        </label>
        <SubmitButton pendingLabel="Verifying…">Verify code</SubmitButton>
      </form>

      <div className="flex flex-col gap-3 border-t border-slate-200/80 pt-4 text-sm sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || isResending || isVerifying}
          className="text-left font-medium text-[#059669] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
        >
          {cooldown > 0
            ? `Resend code in ${cooldown}s`
            : isResending
              ? "Sending…"
              : "Resend code"}
        </button>
        <Link
          className="text-slate-500 underline-offset-4 transition-colors hover:text-slate-900 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/30"
          href="/signup"
        >
          Use another Google account
        </Link>
      </div>
    </div>
  );
}
