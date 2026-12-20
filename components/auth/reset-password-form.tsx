"use client";

import { useActionState } from "react";
import { updatePassword } from "@/app/actions/auth";
import { FieldError, FormFeedback } from "@/components/auth/form-feedback";
import { inputClassName } from "@/components/auth/styles";
import { SubmitButton } from "@/components/auth/submit-button";
import { idleAuthState } from "@/lib/auth/schemas";

export function ResetPasswordForm() {
  const [state, action] = useActionState(updatePassword, idleAuthState);

  return (
    <form action={action} className="flex flex-col gap-4">
      <FormFeedback state={state} />
      <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
        New password
        <input
          className={inputClassName}
          name="password"
          type="password"
          autoComplete="new-password"
          required
        />
        <FieldError messages={state.fieldErrors?.password} />
      </label>
      <SubmitButton pendingLabel="Updating password…">Update password</SubmitButton>
    </form>
  );
}
