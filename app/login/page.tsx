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
      title="Sign in"
      description="Use Google or your email and password. FixNear checks the session on the server before opening a private page."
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
