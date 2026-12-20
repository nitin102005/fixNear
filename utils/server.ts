import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { getSupabaseEnv } from "@/utils/env";

/**
 * Supabase client for Server Components, Server Actions, and Route Handlers.
 * Session cookies are read and written through Next.js `cookies()`.
 * When this runs during rendering, cookie writes can fail; `proxy.ts` refreshes them.
 */
export async function createClient() {
  await io();
  const cookieStore = await cookies();
  const { url, key } = getSupabaseEnv();

  return createServerClient(url, key, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Cookie updates from a Server Component are handled by proxy.ts.
          }
        },
      },
    }
  );
}