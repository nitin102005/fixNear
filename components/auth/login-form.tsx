"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import Link from "next/link";
import { signIn, signInWithGoogle } from "@/app/actions/auth";
import { FieldError, FormFeedback } from "@/components/auth/form-feedback";
import { inputClassName, secondaryButtonClassName } from "@/components/auth/styles";
import { SubmitButton } from "@/components/auth/submit-button";
import { idleAuthState } from "@/lib/auth/schemas";

function GoogleButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={secondaryButtonClassName} disabled={pending}>
      {pending ? "Redirecting to Google…" : "Continue with Google"}
    </button>
  );
}

export function LoginForm({ nextPath, notice }: { nextPath: string; notice?: string }) {
  const [state, action] = useActionState(signIn, idleAuthState);

  return (
    <div className="flex flex-col gap-6">
      {notice ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100">
          {notice}
        </p>
      ) : null}

      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={nextPath} />
        <GoogleButton />
      </form>

      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={nextPath} />
        <FormFeedback state={state} />
        <label className="flex flex-col gap-1 text-sm">
          Email
          <input
            className={inputClassName}
            name="email"
            type="email"
            autoComplete="email"
            required
          />
          <FieldError messages={state.fieldErrors?.email} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Password
          <input
            className={inputClassName}
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
          <FieldError messages={state.fieldErrors?.password} />
        </label>
        <SubmitButton pendingLabel="Signing in…">Sign in</SubmitButton>
      </form>

      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        <Link className="underline" href="/forgot-password">
          Forgot password
        </Link>
        {" · "}
        <Link className="underline" href="/signup">
          Create an account
        </Link>
      </p>
    </div>
  );
}
