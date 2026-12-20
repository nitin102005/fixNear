import { cookies } from "next/headers";

/**
 * Removes every Supabase auth cookie (session, chunks, PKCE/flow verifiers).
 * Use after signing out or when a temporary OAuth session must never survive
 * a redirect (for example, sign-up must stay signed out until OTP verification).
 */
export async function clearSupabaseAuthCookies() {
  try {
    const cookieStore = await cookies();
    for (const { name } of cookieStore.getAll()) {
      if (name.startsWith("sb-") && name.includes("-auth-token")) {
        cookieStore.delete(name);
      }
    }
  } catch {
    // Cookie writes are not possible during Server Component rendering.
  }
}
