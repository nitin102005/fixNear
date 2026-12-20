import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/login-form";
import { AuthScreen, AuthScreenFallback } from "@/components/auth/auth-screen";
import { safeNextPath } from "@/lib/auth/paths";
import { getAuthUser } from "@/lib/auth/session";

async function LoginScreen({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const user = await getAuthUser();
  const params = await searchParams;
  const nextPath = safeNextPath(params.next);

  if (user) redirect(nextPath);

  return (
    <AuthScreen
      title="Welcome back"
      description="Sign in with Google to see local civic reports near you and track fixes together."
      steps={[
        { label: "Google account", state: "active" },
        { label: "Dashboard", state: "upcoming" },
      ]}
    >
      <LoginForm nextPath={nextPath} notice={params.error?.slice(0, 180)} />
    </AuthScreen>
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  return (
    <Suspense fallback={<AuthScreenFallback />}>
      <LoginScreen searchParams={searchParams} />
    </Suspense>
  );
}
