import type { EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/auth/paths";
import { ensureProfileRole } from "@/lib/auth/profile";
import { createClient } from "@/utils/server";

const otpTypes = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

/**
 * Confirms email links that use `token_hash` instead of a PKCE code.
 * Point a Supabase email template here only if you customize it:
 * {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");
  const fallback = type === "recovery" ? "/reset-password" : "/dashboard";
  const next = safeNextPath(url.searchParams.get("next"), fallback);

  if (!tokenHash || !type || !otpTypes.has(type as EmailOtpType)) {
    redirect("/login?error=That%20confirmation%20link%20is%20invalid%20or%20expired.");
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({
    type: type as EmailOtpType,
    token_hash: tokenHash,
  });

  if (error) {
    redirect("/login?error=That%20confirmation%20link%20is%20invalid%20or%20expired.");
  }

  if (data.user) {
    await ensureProfileRole(data.user);
  }

  redirect(next);
}
