import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { AuthScreen, AuthScreenFallback } from "@/components/auth/auth-screen";
import { getAuthUser } from "@/lib/auth/session";

async function ForgotPasswordScreen({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getAuthUser();
  if (user) redirect("/dashboard");
  const params = await searchParams;

  return (
    <AuthScreen
      title="Reset your password"
      description="We will email a reset link if an account exists. The link opens a short-lived session so you can choose a new password."
    >
      <ForgotPasswordForm notice={params.error?.slice(0, 180)} />
    </AuthScreen>
  );
}

export default function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<AuthScreenFallback />}>
      <ForgotPasswordScreen searchParams={searchParams} />
    </Suspense>
  );
}
