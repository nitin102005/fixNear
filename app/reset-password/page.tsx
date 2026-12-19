import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { AuthScreen, AuthScreenFallback } from "@/components/auth/auth-screen";
import { requireAccount } from "@/lib/auth/session";

async function ResetPasswordScreen() {
  await requireAccount("/reset-password");

  return (
    <AuthScreen
      title="Choose a new password"
      description="This page is available only after the reset link has created a verified session."
    >
      <ResetPasswordForm />
    </AuthScreen>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<AuthScreenFallback />}>
      <ResetPasswordScreen />
    </Suspense>
  );
}
