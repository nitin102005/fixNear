"use client";

import { useFormStatus } from "react-dom";
import { buttonClassName } from "@/components/auth/styles";

export function SubmitButton({
  children,
  pendingLabel,
}: {
  children: string;
  pendingLabel: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button type="submit" className={`${buttonClassName} w-full`} disabled={pending}>
      {pending ? pendingLabel : children}
    </button>
  );
}
