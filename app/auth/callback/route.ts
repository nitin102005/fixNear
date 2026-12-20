import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { clearSupabaseAuthCookies } from "@/lib/auth/cookies";
import { safeNextPath } from "@/lib/auth/paths";
import { ensureProfileRole } from "@/lib/auth/profile";
import { createClient } from "@/utils/server";

function errorRedirect(basePath: "/login" | "/signup", message: string): never {
  redirect(`${basePath}?error=${encodeURIComponent(message)}`);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const flow = url.searchParams.get("flow");
  const isSignup = flow === "signup";
  const failurePath = isSignup ? "/signup" : "/login";
  const code = url.searchParams.get("code");
  const providerError =
    url.searchParams.get("error_description") ??
    url.searchParams.get("error_code") ??
    url.searchParams.get("error");

  if (providerError) {
    errorRedirect(failurePath, providerError.slice(0, 180));
  }

  if (!code) {
    errorRedirect(failurePath, "That sign-in link is missing a code.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    errorRedirect(failurePath, "That sign-in link is invalid or expired.");
  }

  if (isSignup) {
    const email = data.user.email;
    if (!email) {
      await supabase.auth.signOut({ scope: "local" });
      await clearSupabaseAuthCookies();
      errorRedirect("/signup", "Your Google account did not include an email address.");
    }

    // Remove the temporary OAuth session locally before anything else so the
    // browser can never reach a protected page before OTP verification.
    await supabase.auth.signOut({ scope: "local" });
    await clearSupabaseAuthCookies();

    const { error: otpError } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
      },
    });

    if (otpError) {
      errorRedirect(
        "/signup",
        "We could not send your one-time code. Please try signing up again.",
      );
    }

    redirect(`/signup/verify?email=${encodeURIComponent(email)}`);
  }

  const role = await ensureProfileRole(data.user);
  revalidatePath("/", "layout");

  let destination = safeNextPath(url.searchParams.get("next"));
  if (role === "admin" && destination === "/dashboard") {
    destination = "/admin";
  } else if (
    role !== "admin" &&
    (destination === "/admin" || destination.startsWith("/admin/"))
  ) {
    destination = "/dashboard";
  }

  redirect(destination);
}
