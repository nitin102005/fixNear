import { createAdminClient } from "@/utils/admin";
import { createClient } from "@/utils/server";

function getAdminEmailSet() {
  const raw = process.env.ADMIN_EMAILS ?? "";
  return new Set(
    raw
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function resolveRoleFromEmail(email?: string | null): "user" | "admin" {
  if (!email) return "user";
  return getAdminEmailSet().has(email.trim().toLowerCase()) ? "admin" : "user";
}

export async function ensureProfileRole(user: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}): Promise<"user" | "admin"> {
  const expectedRole = resolveRoleFromEmail(user.email);
  const metadata = user.user_metadata ?? {};
  const fullName =
    typeof metadata.full_name === "string"
      ? metadata.full_name
      : typeof metadata.name === "string"
        ? metadata.name
        : "";

  const adminSupabase = createAdminClient();
  if (adminSupabase) {
    const { data: existing } = await adminSupabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (existing) {
      if (existing.role !== expectedRole) {
        const { error: updateError } = await adminSupabase
          .from("profiles")
          .update({ role: expectedRole })
          .eq("id", user.id);
        if (!updateError) return expectedRole;
      }
      return existing.role === "admin" ? "admin" : "user";
    }

    const { data: created } = await adminSupabase
      .from("profiles")
      .insert({
        id: user.id,
        email: user.email ?? "",
        full_name: fullName,
        role: expectedRole,
      })
      .select("role")
      .maybeSingle();

    if (created) {
      return created.role === "admin" ? "admin" : "user";
    }
  }

  // Fallback when SUPABASE_SERVICE_ROLE_KEY is not configured: never self-promote.
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (!error && data) {
    return data.role === "admin" ? "admin" : "user";
  }

  const { data: created } = await supabase
    .from("profiles")
    .insert({
      id: user.id,
      email: user.email ?? "",
      full_name: fullName,
      role: "user",
    })
    .select("role")
    .maybeSingle();

  if (created) {
    return created.role === "admin" ? "admin" : "user";
  }

  return "user";
}
