"use client";

import { useActionState } from "react";
import { updateProfile } from "@/app/actions/auth";
import { FieldError, FormFeedback } from "@/components/auth/form-feedback";
import { inputClassName } from "@/components/auth/styles";
import { SubmitButton } from "@/components/auth/submit-button";
import { idleAuthState } from "@/lib/auth/schemas";

export function ProfileForm({
  fullName,
  email,
  role,
}: {
  fullName: string;
  email: string;
  role: string;
}) {
  const [state, action] = useActionState(updateProfile, idleAuthState);

  return (
    <form action={action} className="flex max-w-md flex-col gap-4">
      <FormFeedback state={state} />
      <label className="flex flex-col gap-1 text-sm">
        Name
        <input
          className={inputClassName}
          name="fullName"
          defaultValue={fullName}
          autoComplete="name"
          required
        />
        <FieldError messages={state.fieldErrors?.fullName} />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Email
        <input className={inputClassName} defaultValue={email} disabled readOnly />
      </label>
      <label className="flex flex-col gap-1 text-sm">
        Role
        <input className={inputClassName} defaultValue={role} disabled readOnly />
        <span className="text-zinc-500">
          Role is stored in the database. You cannot grant yourself admin access.
        </span>
      </label>
      <SubmitButton pendingLabel="Saving…">Save profile</SubmitButton>
    </form>
  );
}
