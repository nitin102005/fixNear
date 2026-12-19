"use client";

import { useActionState } from "react";
import Link from "next/link";
import { signUp } from "@/app/actions/auth";
import { FieldError, FormFeedback } from "@/components/auth/form-feedback";
import { inputClassName } from "@/components/auth/styles";
import { SubmitButton } from "@/components/auth/submit-button";
import { idleAuthState } from "@/lib/auth/schemas";

export function SignupForm() {
  const [state, action] = useActionState(signUp, idleAuthState);

  return (
    <form action={action} className="flex flex-col gap-4">
      <FormFeedback state={state} />
      <label className="flex flex-col gap-1 text-sm">
        Name
        <input className={inputClassName} name="fullName" autoComplete="name" required />
        <FieldError messages={state.fieldErrors?.fullName} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Email
        <input className={inputClassName} name="email" type="email" autoComplete="email" required />
        <FieldError messages={state.fieldErrors?.email} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Password
        <input
          className={inputClassName}
          name="password"
          type="password"
          autoComplete="new-password"
          required
        />
        <FieldError messages={state.fieldErrors?.password} />
      </label>
      <SubmitButton pendingLabel="Creating account…">Create account</SubmitButton>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Already registered?{" "}
        <Link className="underline" href="/login">
          Sign in
        </Link>
      </p>
    </form>
  );
}
