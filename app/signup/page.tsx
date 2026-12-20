import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SignupForm } from "@/components/auth/signup-form";
import { AuthScreen, AuthScreenFallback } from "@/components/auth/auth-screen";
import { getAuthUser } from "@/lib/auth/session";

async function SignupScreen({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const user = await getAuthUser();
  if (user) redirect("/dashboard");
  const params = await searchParams;

  return (
    <AuthScreen
      title="Create your account"
      description="Confirm your email with Google, then enter the 6-digit code we send you. New accounts start as normal users."
      steps={[
        { label: "Email", state: "active" },
        { label: "6-digit OTP", state: "upcoming" },
      ]}
    >
      <SignupForm notice={params.error?.slice(0, 180)} />
    </AuthScreen>
  );
}

export default function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <Suspense fallback={<AuthScreenFallback />}>
      <SignupScreen searchParams={searchParams} />
    </Suspense>
  );
}
