"use client";

import { useActionState } from "react";
import Link from "next/link";
import { requestPasswordReset } from "@/app/actions/auth";
import { FieldError, FormFeedback } from "@/components/auth/form-feedback";
import { inputClassName } from "@/components/auth/styles";
import { SubmitButton } from "@/components/auth/submit-button";
import { idleAuthState } from "@/lib/auth/schemas";

export function ForgotPasswordForm({ notice }: { notice?: string }) {
  const [state, action] = useActionState(requestPasswordReset, idleAuthState);

  return (
    <form action={action} className="flex flex-col gap-4">
      {notice ? (
        <p className="rounded-2xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-sm leading-6 text-amber-950">
          {notice}
        </p>
      ) : null}
      <FormFeedback state={state} />
      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        Email
        <input className={inputClassName} name="email" type="email" autoComplete="email" required />
        <FieldError messages={state.fieldErrors?.email} />
      </label>
      <SubmitButton pendingLabel="Sending link…">Send reset link</SubmitButton>
      <p className="text-center text-sm text-slate-600">
        <Link className="font-semibold text-[#059669] underline-offset-4 hover:underline" href="/login">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
