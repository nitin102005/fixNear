import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/auth/paths";
import { createClient } from "@/utils/server";

/**
 * Finishes Google sign-in, email confirmation, and password recovery
 * when Supabase returns a PKCE `code`.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const providerError =
    url.searchParams.get("error_description") ??
    url.searchParams.get("error_code") ??
    url.searchParams.get("error");
  const next = safeNextPath(url.searchParams.get("next"));

  if (providerError) {
    redirect(`/login?error=${encodeURIComponent(providerError.slice(0, 180))}`);
  }

  if (!code) {
    redirect("/login?error=That%20sign-in%20link%20is%20missing%20a%20code.");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    redirect("/login?error=That%20sign-in%20link%20is%20invalid%20or%20expired.");
  }

  redirect(next);
}
