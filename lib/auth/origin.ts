import { headers } from "next/headers";

function firstHeaderValue(value: string | null) {
  return value?.split(",")[0]?.trim() ?? "";
}

/** Origin of the current request, used for Supabase email and OAuth redirects. */
export async function getRequestOrigin() {
  const headerStore = await headers();
  const host =
    firstHeaderValue(headerStore.get("x-forwarded-host")) ||
    firstHeaderValue(headerStore.get("host"));

  if (!host || !/^[A-Za-z0-9.\-:\[\]]+$/.test(host)) {
    throw new Error("The request is missing a valid host header.");
  }

  const forwardedProto = firstHeaderValue(headerStore.get("x-forwarded-proto")).toLowerCase();
  const proto = forwardedProto === "https" ? "https" : "http";
  return `${proto}://${host}`;
}
