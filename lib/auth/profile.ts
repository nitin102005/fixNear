import { createClient } from "@/utils/server";

export async function ensureProfileRole(user: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown> | null;
}): Promise<"user" | "admin"> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (!error && data) {
    return data.role === "admin" ? "admin" : "user";
  }

  const metadata = user.user_metadata ?? {};
  const fullName =
    typeof metadata.full_name === "string"
      ? metadata.full_name
      : typeof metadata.name === "string"
        ? metadata.name
        : "";

  const { data: created, error: insertError } = await supabase
    .from("profiles")
    .insert({
      id: user.id,
      email: user.email ?? "",
      full_name: fullName,
      role: "user",
    })
    .select("role")
    .maybeSingle();

  if (!insertError && created) {
    return created.role === "admin" ? "admin" : "user";
  }

  if (insertError) {
    const { data: existing } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    if (existing) return existing.role === "admin" ? "admin" : "user";
  }

  return "user";
}
