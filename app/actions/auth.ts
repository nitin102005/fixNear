"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getRequestOrigin } from "@/lib/auth/origin";
import { safeNextPath } from "@/lib/auth/paths";
import {
  forgotPasswordSchema,
  loginSchema,
  otpEmailSchema,
  otpVerifySchema,
  profileSchema,
  resetPasswordSchema,
  roleChangeSchema,
  signupSchema,
  zodFieldErrors,
  type AuthFormState,
} from "@/lib/auth/schemas";
import { ensureProfileRole } from "@/lib/auth/profile";
import { clearSupabaseAuthCookies } from "@/lib/auth/cookies";
import { requireAccount, requireAdmin } from "@/lib/auth/session";
import { createClient } from "@/utils/server";

function formText(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function authFailure(error: { message: string }): AuthFormState {
  const message = error.message.toLowerCase();

  if (message.includes("invalid login credentials")) {
    return { status: "error", message: "Email or password is incorrect." };
  }
  if (message.includes("email not confirmed")) {
    return {
      status: "error",
      message: "Confirm your email before signing in. Check your inbox for the link.",
    };
  }
  if (message.includes("user already registered")) {
    return {
      status: "error",
      message: "An account with that email already exists. Sign in instead.",
    };
  }
  if (message.includes("rate limit") || message.includes("too many")) {
    return { status: "error", message: "Too many attempts. Wait a moment and try again." };
  }

  return { status: "error", message: "That request could not be completed. Try again." };
}

export async function sendOtpCode(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = otpEmailSchema.safeParse({
    email: formText(formData, "email"),
  });

  if (!parsed.success) return zodFieldErrors(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data.email,
    options: {
      shouldCreateUser: false,
    },
  });

  if (error) return authFailure(error);

  return {
    status: "success",
    message: `We sent a one-time code to ${parsed.data.email}.`,
    email: parsed.data.email,
  };
}

export async function verifyOtpCode(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = otpVerifySchema.safeParse({
    email: formText(formData, "email"),
    token: formText(formData, "token"),
  });

  if (!parsed.success) return zodFieldErrors(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    email: parsed.data.email,
    token: parsed.data.token,
    type: "email",
  });

  if (error || !data.user) {
    const message = (error?.message ?? "").toLowerCase();
    if (
      message.includes("expired") ||
      message.includes("invalid") ||
      message.includes("token") ||
      message.includes("otp")
    ) {
      return {
        status: "error",
        message: "That code is invalid or expired. Request a new one.",
      };
    }
    return authFailure(error ?? { message: "" });
  }

  const role = await ensureProfileRole(data.user);
  revalidatePath("/", "layout");
  redirect(role === "admin" ? "/admin" : "/dashboard");
}

export async function signUp(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = signupSchema.safeParse({
    fullName: formText(formData, "fullName"),
    email: formText(formData, "email"),
    password: formData.get("password"),
  });

  if (!parsed.success) return zodFieldErrors(parsed.error);

  const supabase = await createClient();
  const origin = await getRequestOrigin();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/dashboard")}`,
      data: {
        full_name: parsed.data.fullName,
      },
    },
  });

  if (error) return authFailure(error);

  if (data.session) {
    revalidatePath("/", "layout");
    redirect("/dashboard");
  }

  return {
    status: "success",
    message: "Check your email and open the confirmation link. Then you can sign in.",
  };
}

export async function signIn(_state: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = loginSchema.safeParse({
    email: formText(formData, "email"),
    password: formData.get("password"),
  });

  if (!parsed.success) return zodFieldErrors(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) return authFailure(error);

  if (data.user) {
    await ensureProfileRole(data.user);
  }

  revalidatePath("/", "layout");
  redirect(safeNextPath(formData.get("next")));
}

export async function signInWithGoogle(formData: FormData) {
  const next = safeNextPath(formData.get("next"));
  const supabase = await createClient();
  const origin = await getRequestOrigin();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });

  if (error || !data.url) {
    redirect("/login?error=Google%20sign-in%20could%20not%20be%20started.");
  }

  redirect(data.url);
}

export async function signUpWithGoogle() {
  const supabase = await createClient();
  const origin = await getRequestOrigin();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback?flow=signup`,
    },
  });

  if (error || !data.url) {
    redirect("/signup?error=Google%20sign-up%20could%20not%20be%20started.");
  }

  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  try {
    await supabase.auth.signOut({ scope: "local" });
  } catch {
    // Still clear cookies so the browser cannot keep a stale session.
  }
  await clearSupabaseAuthCookies();
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function requestPasswordReset(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formText(formData, "email"),
  });

  if (!parsed.success) return zodFieldErrors(parsed.error);

  const supabase = await createClient();
  const origin = await getRequestOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/reset-password")}`,
  });

  if (error) return authFailure(error);

  return {
    status: "success",
    message: "If an account exists for that email, a reset link is on its way.",
  };
}

export async function updatePassword(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  await requireAccount("/reset-password");
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
  });

  if (!parsed.success) return zodFieldErrors(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) return authFailure(error);

  revalidatePath("/", "layout");
  redirect("/dashboard?message=Password%20updated.");
}

export async function updateProfile(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const account = await requireAccount("/dashboard/profile");

  if (account.profileWarning) {
    return { status: "error", message: account.profileWarning };
  }

  const parsed = profileSchema.safeParse({
    fullName: formText(formData, "fullName"),
  });

  if (!parsed.success) return zodFieldErrors(parsed.error);

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName })
    .eq("id", account.id)
    .select("id")
    .maybeSingle();

  if (error || !updated) {
    return { status: "error", message: "Your profile could not be saved." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/profile");
  return { status: "success", message: "Profile saved." };
}

export async function updateUserRole(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const admin = await requireAdmin();
  const parsed = roleChangeSchema.safeParse({
    userId: formText(formData, "userId"),
    role: formText(formData, "role"),
  });

  if (!parsed.success) return zodFieldErrors(parsed.error);

  if (parsed.data.userId === admin.id && parsed.data.role !== "admin") {
    return {
      status: "error",
      message: "You cannot remove your own admin role. Ask another admin to do that.",
    };
  }

  const supabase = await createClient();
  const { data: updated, error } = await supabase
    .from("profiles")
    .update({ role: parsed.data.role })
    .eq("id", parsed.data.userId)
    .select("id, role")
    .maybeSingle();

  if (error || !updated) {
    return { status: "error", message: "That role could not be changed." };
  }

  revalidatePath("/admin");
  revalidatePath("/dashboard");
  return { status: "success", message: "Role updated." };
}
