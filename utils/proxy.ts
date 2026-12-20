import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth/paths";
import { getSupabaseEnv } from "@/utils/env";

function copySetCookies(from: NextResponse, to: NextResponse) {
  from.headers.getSetCookie().forEach((cookie) => {
    to.headers.append("set-cookie", cookie);
  });
}

function isGuestOnly(pathname: string) {
  return (
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/signup/verify" ||
    pathname === "/forgot-password"
  );
}

function isProtected(pathname: string) {
  return (
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/admin") ||
    pathname === "/reset-password"
  );
}

/**
 * Refreshes the Supabase session cookie and applies optimistic redirects.
 * This is not the authorization boundary. Pages and actions call `getUser()`
 * and read `profiles.role` before they show private data.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const { url, key } = getSupabaseEnv();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  let isAuthenticated = false;
  try {
    const { data, error } = await supabase.auth.getUser();
    isAuthenticated = !error && Boolean(data.user);
  } catch {
    isAuthenticated = false;
  }
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/auth/")) {
    return supabaseResponse;
  }

  if (!isAuthenticated && isProtected(pathname)) {
    const redirectUrl = request.nextUrl.clone();
    if (pathname === "/reset-password") {
      redirectUrl.pathname = "/forgot-password";
      redirectUrl.search = "";
      redirectUrl.searchParams.set(
        "error",
        "Open the reset link from your email, then choose a new password.",
      );
    } else {
      redirectUrl.pathname = "/login";
      redirectUrl.search = "";
      redirectUrl.searchParams.set("next", pathname);
    }
    const redirectResponse = NextResponse.redirect(redirectUrl);
    copySetCookies(supabaseResponse, redirectResponse);
    return redirectResponse;
  }

  if (isAuthenticated && isGuestOnly(pathname)) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = safeNextPath(request.nextUrl.searchParams.get("next"));
    redirectUrl.search = "";
    const redirectResponse = NextResponse.redirect(redirectUrl);
    copySetCookies(supabaseResponse, redirectResponse);
    return redirectResponse;
  }

  return supabaseResponse;
}
