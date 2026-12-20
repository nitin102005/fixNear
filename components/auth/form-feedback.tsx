import type { AuthFormState } from "@/lib/auth/schemas";

export function FormFeedback({ state }: { state: AuthFormState }) {
  if (!state.message) return null;

  const tone =
    state.status === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : "border-red-200 bg-red-50 text-[#DC2626]";

  return (
    <p
      className={`rounded-2xl border px-3.5 py-2.5 text-sm leading-6 ${tone}`}
      role={state.status === "error" ? "alert" : "status"}
      aria-live={state.status === "error" ? "assertive" : "polite"}
    >
      {state.message}
    </p>
  );
}

export function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return (
    <p role="alert" className="text-sm text-[#DC2626]">
      {messages[0]}
    </p>
  );
}
