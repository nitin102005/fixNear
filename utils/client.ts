import { createBrowserClient } from "@supabase/ssr";
import { getSupabaseEnv } from "@/utils/env";

/** Browser Supabase client. Auth screens currently use Server Actions instead. */
export function createClient() {
  const { url, key } = getSupabaseEnv();
  return createBrowserClient(url, key);
}