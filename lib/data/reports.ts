import { createClient } from "@/utils/server";
import { getAuthUser } from "@/lib/auth/session";
import {
  authorFromProfile,
  formatDateTime,
  formatRelativeTime,
  POST_CATEGORIES,
  type ActivityEvent,
  type ActivityType,
  type CivicPost,
  type PostCategory,
  type ReportComment,
} from "@/lib/data/posts";
import {
  mapReportTrust,
  REPORT_TRUST_COLUMNS,
  type ReportTrustRow,
} from "@/lib/data/report-trust";

type ProfileRow = {
  id: string;
  full_name: string | null;
  username: string | null;
};

type ReportRow = ReportTrustRow & {
  id: string;
  author_id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  urgent: boolean;
  verified: boolean;
  created_at: string;
  resolved_at: string | null;
  state: string | null;
  city: string | null;
  area: string | null;
  location_name: string | null;
  latitude: number | null;
  longitude: number | null;
  upvotes_count: number;
  confirmations_count: number;
  comments_count: number;
  report_images?: { id?: string; url: string; position: number }[] | null;
};

type ReportEventRow = {
  id: number;
  report_id: string;
  actor_id: string | null;
  type: string;
  detail: string;
  created_at: string;
  reports?: { title: string } | { title: string }[] | null;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const REPORT_COLUMNS = `id, author_id, title, description, category, urgent,
  created_at, resolved_at, state, city, area, location_name, latitude, longitude,
  comments_count,
  ${REPORT_TRUST_COLUMNS},
  report_images ( url, position )`;

// Older setups may not have run 002_system_upgrades.sql or the AI realness
// migration yet. Core report browsing still works without those columns.
const LEGACY_REPORT_COLUMNS = `id, author_id, title, description, category, status, urgent, verified,
  created_at, resolved_at, state, city, area, location_name, latitude, longitude,
  upvotes_count, confirmations_count, comments_count,
  report_images ( url, position )`;

const OPTIONAL_REPORT_COLUMNS = [
  "is_critical",
  "criticality_score",
  "escalated_at",
  "realness_score",
  "ai_realness_score",
  "ai_eval_status",
  "ai_eval_reason",
  "fixed_votes_count",
  "fixed_at",
];

export const SCHEMA_SETUP_MESSAGE =
  "Civic reports are not set up yet. Run the Supabase migrations in order (20251219120000_profiles_and_rls.sql, 20251220120000_reports_and_civic_actions.sql, 20261220130000_report_notifications.sql, 002_system_upgrades.sql, 20261221120000_ai_realness_and_fixed_votes.sql, 20261221130000_delete_own_reports.sql), then refresh.";

export function isMissingReportFeatureColumnError(error: {
  code?: string;
  message?: string;
  details?: string | null;
}) {
  const message = `${error.message ?? ""} ${error.details ?? ""}`;
  const mentionsOptionalColumn = OPTIONAL_REPORT_COLUMNS.some((column) =>
    new RegExp(`\\b${column}\\b`).test(message),
  );
  if (!mentionsOptionalColumn) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /column .*does not exist/i.test(message) ||
    /could not find the .* column/i.test(message)
  );
}

/** @deprecated Use isMissingReportFeatureColumnError. */
export const isMissingCriticalColumnError = isMissingReportFeatureColumnError;

export function isMissingSchemaError(error: {
  code?: string;
  message?: string;
  details?: string | null;
}) {
  const message = `${error.message ?? ""} ${error.details ?? ""}`;
  return (
    error.code === "PGRST205" ||
    error.code === "PGRST200" ||
    error.code === "42P01" ||
    error.code === "42703" ||
    /could not find the table/i.test(message) ||
    /could not find a relationship/i.test(message) ||
    /schema cache/i.test(message) ||
    /column .* does not exist/i.test(message)
  );
}

export function isUuid(value: string) {
  return UUID_PATTERN.test(value);
}

function normalizeCategory(value: string): PostCategory {
  return (POST_CATEGORIES as readonly string[]).includes(value)
    ? (value as PostCategory)
    : "Roads";
}


function mapAuthor(
  profile: ProfileRow | undefined,
  fallbackId: string,
  email = "",
) {
  const author = authorFromProfile(profile, fallbackId, email);
  return {
    ...author,
    avatarUrl: null,
  };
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

function mapReport(
  row: ReportRow,
  profile: ProfileRow | undefined,
  viewer: {
    id: string | null;
    upvoted: Set<string>;
    confirmed: Set<string>;
    fixed: Set<string>;
  },
  now: number,
): CivicPost {
  const author = mapAuthor(profile, row.author_id);
  const trust = mapReportTrust(row);
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: normalizeCategory(row.category),
    status: trust.status,
    urgent: row.urgent,
    verified: trust.verified,
    author,
    createdAt: row.created_at,
    timeAgo: formatRelativeTime(row.created_at, now),
    createdLabel: formatDateTime(row.created_at),
    images: [...(row.report_images ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((image) => image.url),
    location: {
      name: row.location_name?.trim() || row.area?.trim() || row.city?.trim() || "Unknown location",
      area: [row.area?.trim(), row.city?.trim()].filter(Boolean).join(", "),
      city: row.city?.trim() || "",
      state: row.state?.trim() || "",
      lat: row.latitude ?? 0,
      lng: row.longitude ?? 0,
    },
    upvotes: trust.upvotes,
    confirms: trust.confirms,
    comments: row.comments_count ?? 0,
    isCritical: trust.isCritical,
    criticalityScore: trust.criticalityScore,
    escalatedAt: trust.escalatedAt,
    realnessScore: trust.realnessScore,
    aiRealnessScore: trust.aiRealnessScore,
    aiEvalStatus: trust.aiEvalStatus,
    aiEvalReason: trust.aiEvalReason,
    fixedVotes: trust.fixedVotes,
    isFixed: trust.isFixed,
    isOwner: Boolean(viewer.id && viewer.id === row.author_id),
    viewerUpvoted: viewer.id ? viewer.upvoted.has(row.id) : false,
    viewerConfirmed: viewer.id ? viewer.confirmed.has(row.id) : false,
    viewerFixed: viewer.id ? viewer.fixed.has(row.id) : false,
    resolvedAt: row.resolved_at,
  };
}

export async function listReports(): Promise<{
  posts: CivicPost[];
  error: string | null;
}> {
  const supabase = await createClient();
  const user = await getAuthUser();

  let result = await supabase
    .from("reports")
    .select(REPORT_COLUMNS)
    .order("created_at", { ascending: false })
    .order("position", { referencedTable: "report_images", ascending: true });

  if (result.error && isMissingReportFeatureColumnError(result.error)) {
    result = (await supabase
      .from("reports")
      .select(LEGACY_REPORT_COLUMNS)
      .order("created_at", { ascending: false })
      .order("position", { referencedTable: "report_images", ascending: true })) as unknown as typeof result;
  }

  const { data, error } = result;

  if (error) {
    return {
      posts: [],
      error: isMissingSchemaError(error) ? SCHEMA_SETUP_MESSAGE : "Reports could not be loaded. Try refreshing.",
    };
  }

  const rows = (data ?? []) as ReportRow[];
  const profiles = await loadProfiles(
    supabase,
    rows.map((row) => row.author_id),
  );

  const upvoted = new Set<string>();
  const confirmed = new Set<string>();
  const fixed = new Set<string>();

  if (user) {
    const [upvoteResult, confirmResult, fixedResult] = await Promise.all([
      supabase.from("report_upvotes").select("report_id").eq("user_id", user.id),
      supabase
        .from("report_confirmations")
        .select("report_id")
        .eq("user_id", user.id),
      supabase
        .from("report_fixed_votes")
        .select("report_id")
        .eq("user_id", user.id),
    ]);

    for (const row of (upvoteResult.data ?? []) as { report_id: string }[]) {
      upvoted.add(row.report_id);
    }
    for (const row of (confirmResult.data ?? []) as { report_id: string }[]) {
      confirmed.add(row.report_id);
    }
    for (const row of (fixedResult.data ?? []) as { report_id: string }[]) {
      fixed.add(row.report_id);
    }
  }

  const now = Date.now();
  const viewer = { id: user?.id ?? null, upvoted, confirmed, fixed };
  return {
    posts: rows.map((row) =>
      mapReport(row, profiles.get(row.author_id), viewer, now),
    ),
    error: null,
  };
}

export async function getReportDetail(id: string): Promise<{
  report: CivicPost | null;
  comments: ReportComment[];
  events: ActivityEvent[];
  error: string | null;
}> {
  if (!isUuid(id)) {
    return { report: null, comments: [], events: [], error: null };
  }

  const supabase = await createClient();
  const user = await getAuthUser();

  let detailResult = await supabase
    .from("reports")
    .select(REPORT_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (detailResult.error && isMissingReportFeatureColumnError(detailResult.error)) {
    detailResult = (await supabase
      .from("reports")
      .select(LEGACY_REPORT_COLUMNS)
      .eq("id", id)
      .maybeSingle()) as unknown as typeof detailResult;
  }

  const { data, error } = detailResult;

  if (error) {
    return {
      report: null,
      comments: [],
      events: [],
      error: isMissingSchemaError(error) ? SCHEMA_SETUP_MESSAGE : "This report could not be loaded.",
    };
  }

  if (!data) {
    return { report: null, comments: [], events: [], error: null };
  }

  const row = data as ReportRow;
  const now = Date.now();

  const [commentsResult, eventsResult, upvoteResult, confirmResult, fixedResult] =
    await Promise.all([
      supabase
        .from("report_comments")
        .select("id, author_id, body, created_at")
        .eq("report_id", id)
        .order("created_at", { ascending: true }),
      supabase
        .from("report_events")
        .select("id, report_id, actor_id, type, detail, created_at")
        .eq("report_id", id)
        .order("created_at", { ascending: true }),
      user
        ? supabase
            .from("report_upvotes")
            .select("report_id")
            .eq("report_id", id)
            .eq("user_id", user.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      user
        ? supabase
            .from("report_confirmations")
            .select("report_id")
            .eq("report_id", id)
            .eq("user_id", user.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
      user
        ? supabase
            .from("report_fixed_votes")
            .select("report_id")
            .eq("report_id", id)
            .eq("user_id", user.id)
            .maybeSingle()
        : Promise.resolve({ data: null }),
    ]);

  const viewer = {
    id: user?.id ?? null,
    upvoted: new Set(upvoteResult.data ? [id] : []),
    confirmed: new Set(confirmResult.data ? [id] : []),
    fixed: new Set(fixedResult.data ? [id] : []),
  };

  const commentRows = (commentsResult.data ?? []) as {
    id: string;
    author_id: string;
    body: string;
    created_at: string;
  }[];
  const eventRows = (eventsResult.data ?? []) as ReportEventRow[];

  const allProfiles = await loadProfiles(supabase, [
    row.author_id,
    ...commentRows.map((comment) => comment.author_id),
    ...eventRows.map((event) => event.actor_id ?? "").filter(Boolean),
  ]);

  const report = mapReport(row, allProfiles.get(row.author_id), viewer, now);
  const comments: ReportComment[] = commentRows.map((comment) => ({
    id: comment.id,
    body: comment.body,
    createdAt: comment.created_at,
    timeAgo: formatRelativeTime(comment.created_at, now),
    author: mapAuthor(allProfiles.get(comment.author_id), comment.author_id),
  }));

  const events: ActivityEvent[] = eventRows.map((event) => {
    const actor = event.actor_id ? allProfiles.get(event.actor_id) : undefined;
    return {
      id: event.id,
      reportId: event.report_id,
      reportTitle: row.title,
      actorName: actor?.full_name || "Neighbour",
      actorUsername: actor?.username || "neighbour",
      type: event.type as ActivityType,
      detail: event.detail,
      createdAt: event.created_at,
      timeAgo: formatRelativeTime(event.created_at, now),
    };
  });

  return { report, comments, events, error: null };
}

export async function listRecentEvents(limit = 20): Promise<{
  events: ActivityEvent[];
  error: string | null;
}> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("report_events")
    .select("id, report_id, actor_id, type, detail, created_at, reports(title)")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) {
    return {
      events: [],
      error: isMissingSchemaError(error) ? SCHEMA_SETUP_MESSAGE : "Activity could not be loaded.",
    };
  }

  const rows = (data ?? []) as ReportEventRow[];
  const profiles = await loadProfiles(
    supabase,
    rows.map((row) => row.actor_id ?? "").filter(Boolean),
  );
  const now = Date.now();

  const events = rows.map((row) => {
    const actor = row.actor_id ? profiles.get(row.actor_id) : undefined;
    const reportRelation = Array.isArray(row.reports)
      ? row.reports[0]
      : row.reports;
    return {
      id: row.id,
      reportId: row.report_id,
      reportTitle: reportRelation?.title ?? "Civic report",
      actorName: actor?.full_name || "Neighbour",
      actorUsername: actor?.username || "neighbour",
      type: row.type as ActivityType,
      detail: row.detail,
      createdAt: row.created_at,
      timeAgo: formatRelativeTime(row.created_at, now),
    };
  });

  return { events, error: null };
}
