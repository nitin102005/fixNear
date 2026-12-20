import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthScreen, AuthScreenFallback } from "@/components/auth/auth-screen";
import { OtpVerifyForm } from "@/components/auth/otp-form";
import { otpEmailSchema } from "@/lib/auth/schemas";

async function SignupVerifyScreen({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  const params = await searchParams;
  const parsed = otpEmailSchema.safeParse({ email: params.email?.trim() ?? "" });

  if (!parsed.success) {
    redirect("/signup?error=Start%20sign%20up%20with%20Google%20again.");
  }

  return (
    <AuthScreen
      title="Verify your email"
      description="We sent a one-time code to your Google email. Enter it to finish creating your FixNear account."
      steps={[
        { label: "Google account", state: "done" },
        { label: "Verify OTP", state: "active" },
      ]}
    >
      <OtpVerifyForm email={parsed.data.email} />
    </AuthScreen>
  );
}

export default function SignupVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>;
}) {
  return (
    <Suspense fallback={<AuthScreenFallback />}>
      <SignupVerifyScreen searchParams={searchParams} />
    </Suspense>
  );
}
