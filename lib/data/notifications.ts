import { createClient } from "@/utils/server";
import { getAuthUser } from "@/lib/auth/session";
import {
  authorFromProfile,
  formatRelativeTime,
} from "@/lib/data/posts";
import { isMissingSchemaError, SCHEMA_SETUP_MESSAGE } from "@/lib/data/reports";

/** Activity on a report that should notify its author. */
export const NOTIFICATION_TYPES = [
  "upvoted",
  "confirmed",
  "commented",
  "resolved",
  "verified",
  "rejected",
  "status_changed",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export type AppNotification = {
  id: number;
  reportId: string;
  reportTitle: string;
  type: NotificationType;
  detail: string;
  actorName: string;
  actorUsername: string;
  actorInitials: string;
  actorTint: string;
  createdAt: string;
  timeAgo: string;
  read: boolean;
};

export type NotificationsListResult = {
  notifications: AppNotification[];
  unreadCount: number;
  /** True when the read-receipts migration has not been applied yet. */
  schemaMissing: boolean;
  error: string | null;
};

type ProfileRow = {
  id: string;
  full_name: string | null;
  username: string | null;
};

type NotificationEventRow = {
  id: number;
  report_id: string;
  actor_id: string | null;
  type: string;
  detail: string;
  created_at: string;
  reports?:
    | { id: string; title: string; author_id?: string }
    | { id: string; title: string; author_id?: string }[]
    | null;
};

const READ_SETUP_MESSAGE =
  "Run supabase/migrations/20261220130000_report_notifications.sql in the Supabase SQL editor to save notification read state.";

function isNotificationType(value: string): value is NotificationType {
  return (NOTIFICATION_TYPES as readonly string[]).includes(value);
}

function notificationError(error: {
  code?: string;
  message?: string;
  details?: string | null;
}) {
  return isMissingSchemaError(error)
    ? READ_SETUP_MESSAGE
    : "Notifications could not be updated. Try again.";
}

async function loadProfiles(
  supabase: Awaited<ReturnType<typeof createClient>>,
  ids: string[],
) {
  const unique = Array.from(new Set(ids.filter(Boolean)));
  const map = new Map<string, ProfileRow>();
  if (!unique.length) return map;

  const { data, error } = await supabase
    .from("public_profiles")
    .select("id, full_name, username")
    .in("id", unique);

  if (error || !data) return map;
  for (const row of data as ProfileRow[]) {
    map.set(row.id, row);
  }
  return map;
}

function actorFor(
  row: NotificationEventRow,
  profiles: Map<string, ProfileRow>,
) {
  if (!row.actor_id) {
    return {
      name: "FixNear updates",
      username: "fixnear",
      initials: "FN",
      tint: "bg-slate-800",
    };
  }

  const profile = profiles.get(row.actor_id);
  const author = authorFromProfile(profile, row.actor_id);
  if (!profile) {
    return { ...author, name: "A neighbour", initials: "AN" };
  }
  return {
    name: author.name,
    username: author.username,
    initials: author.initials,
    tint: author.tint,
  };
}

function reportSummary(row: NotificationEventRow) {
  const relation = Array.isArray(row.reports) ? row.reports[0] : row.reports;
  return relation?.title?.trim() || "your report";
}

export async function listMyNotifications(
  limit = 40,
): Promise<NotificationsListResult> {
  const user = await getAuthUser();
  if (!user) {
    return { notifications: [], unreadCount: 0, schemaMissing: false, error: null };
  }

  const supabase = await createClient();
  const fetchLimit = Math.max(limit, Math.min(limit * 2, 100));

  const { data, error } = await supabase
    .from("report_events")
    .select(
      `id, report_id, actor_id, type, detail, created_at,
       reports!inner ( id, title, author_id )`,
    )
    .eq("reports.author_id", user.id)
    .in("type", [...NOTIFICATION_TYPES])
    .order("created_at", { ascending: false })
    .limit(fetchLimit);

  if (error) {
    return {
      notifications: [],
      unreadCount: 0,
      schemaMissing: false,
      error: isMissingSchemaError(error)
        ? SCHEMA_SETUP_MESSAGE
        : "Notifications could not be loaded. Try refreshing.",
    };
  }

  const rows = ((data ?? []) as NotificationEventRow[])
    .filter((row) => row.actor_id !== user.id && isNotificationType(row.type))
    .slice(0, limit);

  if (!rows.length) {
    return { notifications: [], unreadCount: 0, schemaMissing: false, error: null };
  }

  let schemaMissing = false;
  const readIds = new Set<number>();

  const [readResult, profiles] = await Promise.all([
    supabase
      .from("report_event_reads")
      .select("event_id")
      .eq("user_id", user.id)
      .in(
        "event_id",
        rows.map((row) => row.id),
      ),
    loadProfiles(
      supabase,
      rows.map((row) => row.actor_id ?? "").filter(Boolean),
    ),
  ]);

  if (readResult.error) {
    if (isMissingSchemaError(readResult.error)) schemaMissing = true;
  } else {
    for (const row of (readResult.data ?? []) as { event_id: number }[]) {
      readIds.add(row.event_id);
    }
  }

  const now = Date.now();
  const notifications: AppNotification[] = rows.map((row) => {
    const actor = actorFor(row, profiles);
    return {
      id: row.id,
      reportId: row.report_id,
      reportTitle: reportSummary(row),
      type: row.type as NotificationType,
      detail: row.detail?.trim() ?? "",
      actorName: actor.name,
      actorUsername: actor.username,
      actorInitials: actor.initials,
      actorTint: actor.tint,
      createdAt: row.created_at,
      timeAgo: formatRelativeTime(row.created_at, now),
      read: readIds.has(row.id),
    };
  });

  const unreadCount = notifications.filter((item) => !item.read).length;
  return { notifications, unreadCount, schemaMissing, error: null };
}

/**
 * Marks notifications as seen for the signed-in user. When `ids` is omitted,
 * every notification on the user's own reports is marked read.
 */
export async function markMyNotificationsRead(
  ids?: number[],
): Promise<{ ok: true } | { ok: false; message: string }> {
  const user = await getAuthUser();
  if (!user) {
    return { ok: false, message: "Sign in to update notifications." };
  }

  const supabase = await createClient();
  let eventIds = (ids ?? []).filter(
    (id) => Number.isInteger(id) && id > 0,
  );

  if (!eventIds.length) {
    const { data, error } = await supabase
      .from("report_events")
      .select("id, actor_id, reports!inner ( author_id )")
      .eq("reports.author_id", user.id)
      .in("type", [...NOTIFICATION_TYPES])
      .order("created_at", { ascending: false })
      .limit(500);

    if (error) return { ok: false, message: notificationError(error) };

    const rows = (data ?? []) as { id: number; actor_id: string | null }[];
    eventIds = rows
      .filter((row) => row.actor_id !== user.id)
      .map((row) => row.id);
  }

  if (!eventIds.length) return { ok: true };

  for (let index = 0; index < eventIds.length; index += 200) {
    const chunk = eventIds
      .slice(index, index + 200)
      .map((eventId) => ({ user_id: user.id, event_id: eventId }));

    const { error } = await supabase
      .from("report_event_reads")
      .upsert(chunk, { onConflict: "user_id,event_id", ignoreDuplicates: true });

    if (error) return { ok: false, message: notificationError(error) };
  }

  return { ok: true };
}
