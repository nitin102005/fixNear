import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SignupForm } from "@/components/auth/signup-form";
import { AuthScreen, AuthScreenFallback } from "@/components/auth/auth-screen";
import { getAuthUser } from "@/lib/auth/session";

async function SignupScreen() {
  const user = await getAuthUser();
  if (user) redirect("/dashboard");

  return (
    <AuthScreen
      title="Create your account"
      description="New accounts start as a normal user. Admin access is granted only by an existing admin, and the database rejects self-promotion."
    >
      <SignupForm />
    </AuthScreen>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={<AuthScreenFallback />}>
      <SignupScreen />
    </Suspense>
  );
}
