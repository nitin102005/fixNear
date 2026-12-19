/**
 * Allows only same-site relative paths.
 * This blocks open redirects such as `https://evil.test` or `//evil.test`.
 */
export function safeNextPath(value: unknown, fallback = "/dashboard") {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return fallback;
  }
  if (value.includes("://") || value.includes("\\") || value.includes("\n") || value.includes("\r")) {
    return fallback;
  }

  const pathOnly = value.split("?")[0]?.split("#")[0] ?? value;
  if (
    pathOnly === "/login" ||
    pathOnly === "/signup" ||
    pathOnly === "/forgot-password" ||
    pathOnly.startsWith("/auth/")
  ) {
    return fallback;
  }

  return value;
}
