"use client";

import { useFormStatus } from "react-dom";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { signInWithGoogle } from "@/app/actions/auth";
import { GoogleIcon } from "@/components/auth/google-icon";
import { secondaryButtonClassName } from "@/components/auth/styles";

function GoogleButton() {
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
          Continue with Google
        </>
      )}
    </button>
  );
}

export function LoginForm({ nextPath, notice }: { nextPath: string; notice?: string }) {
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

      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={nextPath} />
        <GoogleButton />
      </form>

      <p className="flex items-center justify-center gap-2 text-xs text-slate-500">
        <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
        Secure Google OAuth — no passwords stored.
      </p>

      <p className="border-t border-slate-200/80 pt-5 text-center text-sm text-slate-600">
        New to FixNear?{" "}
        <Link className="font-semibold text-[#059669] hover:underline" href="/signup">
          Create an account
        </Link>
      </p>
    </div>
  );
}
