import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/utils/server";

export type AppRole = "user" | "admin";

/**
 * Account data that is safe to render.
 * `role` comes only from `public.profiles`. User metadata is never treated as a role.
 */
export type Account = {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  role: AppRole | "unknown";
  profileWarning: string | null;
};

const PROFILE_SETUP_WARNING =
  "Your sign-in works, but the profiles table is not ready. In the Supabase SQL editor, run supabase/migrations/20251219120000_profiles_and_rls.sql, then refresh.";

export const getAuthUser = cache(async () => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    return null;
  }

  return data.user;
});

function metadataName(metadata: Record<string, unknown>) {
  if (typeof metadata.full_name === "string") return metadata.full_name;
  if (typeof metadata.name === "string") return metadata.name;
  return "";
}

function metadataAvatar(metadata: Record<string, unknown>) {
  return typeof metadata.avatar_url === "string" ? metadata.avatar_url : null;
}

function isMissingProfilesTable(error: { code?: string; message?: string }) {
  return (
    error.code === "PGRST205" ||
    error.code === "42P01" ||
    /could not find the table/i.test(error.message ?? "") ||
    /schema cache/i.test(error.message ?? "")
  );
}

/**
 * Loads the signed-in account.
 * Returns null when Supabase Auth has no verified user for this request.
 * A missing or broken profile never becomes an admin account.
 */
export const getAccount = cache(async (): Promise<Account | null> => {
  const user = await getAuthUser();
  if (!user) return null;

  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  const fallback: Account = {
    id: user.id,
    email: user.email ?? "",
    fullName: metadataName(metadata),
    avatarUrl: metadataAvatar(metadata),
    role: "unknown",
    profileWarning: PROFILE_SETUP_WARNING,
  };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, avatar_url, role")
    .eq("id", user.id)
    .maybeSingle();

  if (error) {
    return {
      ...fallback,
      profileWarning: isMissingProfilesTable(error)
        ? PROFILE_SETUP_WARNING
        : "Your profile could not be loaded. Refresh and try again.",
    };
  }

  if (!data) return fallback;

  const role = data.role === "admin" || data.role === "user" ? data.role : "unknown";

  return {
    id: data.id,
    email: data.email || fallback.email,
    fullName: data.full_name ?? "",
    avatarUrl: data.avatar_url,
    role,
    profileWarning:
      role === "unknown"
        ? "This profile has an unrecognized role, so admin tools stay closed."
        : null,
  };
});

export async function requireAccount(nextPath: string) {
  const account = await getAccount();
  if (!account) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return account;
}

/** Server-side admin gate. Hiding a link is not enough; pages and actions call this. */
export async function requireAdmin() {
  const account = await requireAccount("/admin");
  if (account.role !== "admin") {
    redirect("/dashboard");
  }
  return account;
}

export type ManagedUser = {
  id: string;
  email: string | null;
  fullName: string;
  role: string;
  createdAt: string;
};

export async function listAccountsForAdmin(): Promise<
  { users: ManagedUser[]; error: string | null }
> {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, email, full_name, role, created_at")
    .order("created_at", { ascending: true });

  if (error || !data) {
    return { users: [], error: "Users could not be loaded." };
  }

  return {
    error: null,
    users: data.map((row) => ({
      id: row.id,
      email: row.email,
      fullName: row.full_name ?? "",
      role: row.role,
      createdAt: row.created_at,
    })),
  };
}
