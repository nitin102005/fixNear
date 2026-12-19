import type { AuthFormState } from "@/lib/auth/schemas";

export function FormFeedback({ state }: { state: AuthFormState }) {
  if (!state.message) return null;

  const tone =
    state.status === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-100"
      : "border-red-200 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100";

  return (
    <p className={`rounded-lg border px-3 py-2 text-sm ${tone}`} role="status">
      {state.message}
    </p>
  );
}

export function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <p className="text-sm text-red-600 dark:text-red-400">{messages[0]}</p>;
}
