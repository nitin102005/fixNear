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
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-100">
          {notice}
        </p>
      ) : null}
      <FormFeedback state={state} />
      <label className="flex flex-col gap-1 text-sm">
        Email
        <input className={inputClassName} name="email" type="email" autoComplete="email" required />
        <FieldError messages={state.fieldErrors?.email} />
      </label>
      <SubmitButton pendingLabel="Sending link…">Send reset link</SubmitButton>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        <Link className="underline" href="/login">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
