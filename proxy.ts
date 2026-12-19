import { type NextRequest } from "next/server";
import { updateSession } from "@/utils/proxy";

/**
 * Next.js 16 renamed Middleware to Proxy.
 * This file keeps the Supabase session cookie fresh and redirects guests
 * away from private pages before rendering starts.
 */
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
