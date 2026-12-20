"use client";

import { useFormStatus } from "react-dom";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { signUpWithGoogle } from "@/app/actions/auth";
import { GoogleIcon } from "@/components/auth/google-icon";
import { secondaryButtonClassName } from "@/components/auth/styles";

function GoogleSignupButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={secondaryButtonClassName} disabled={pending}>
      {pending ? (
        <>
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-slate-700" />
          Redirecting to Google…
        </>
      ) : (
        <>
          <GoogleIcon />
          Sign up with Google
        </>
      )}
    </button>
  );
}

export function SignupForm({ notice }: { notice?: string }) {
  return (
    <div className="flex flex-col gap-5">
      {notice ? (
        <p
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50/90 px-3.5 py-2.5 text-sm leading-6 text-[#DC2626]"
        >
          {notice}
        </p>
      ) : null}

      <form action={signUpWithGoogle}>
        <GoogleSignupButton />
      </form>

      <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200/70 bg-emerald-50/70 px-3.5 py-3 text-xs leading-5 text-emerald-900">
        <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
        <span>
          After Google confirms your account, we will email you a one-time code to verify it.
        </span>
      </div>

      <p className="border-t border-slate-200/80 pt-5 text-center text-sm text-slate-600">
        Already registered?{" "}
        <Link className="font-semibold text-[#059669] hover:underline" href="/login">
          Sign in
        </Link>
      </p>
    </div>
  );
}
