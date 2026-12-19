"use client";

import { useActionState } from "react";
import { updateUserRole } from "@/app/actions/auth";
import { FormFeedback } from "@/components/auth/form-feedback";
import { buttonClassName, inputClassName } from "@/components/auth/styles";
import { idleAuthState } from "@/lib/auth/schemas";
import { useFormStatus } from "react-dom";

function SaveRoleButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={buttonClassName} disabled={pending}>
      {pending ? "Saving…" : "Save role"}
    </button>
  );
}

export function RoleForm({
  userId,
  role,
  isSelf,
}: {
  userId: string;
  role: string;
  isSelf: boolean;
}) {
  const [state, action] = useActionState(updateUserRole, idleAuthState);

  return (
    <form action={action} className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <input type="hidden" name="userId" value={userId} />
      <select
        className={inputClassName}
        name="role"
        defaultValue={role === "admin" ? "admin" : "user"}
        disabled={isSelf}
        aria-label="Role"
      >
        <option value="user">user</option>
        <option value="admin">admin</option>
      </select>
      {isSelf ? <span className="text-sm text-zinc-500">This is you</span> : <SaveRoleButton />}
      <FormFeedback state={state} />
    </form>
  );
}
