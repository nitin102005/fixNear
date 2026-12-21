export const POST_CATEGORIES = ["Roads", "Garbage", "Water", "Streetlights"] as const;
export type PostCategory = (typeof POST_CATEGORIES)[number];

export const POST_STATUSES = [
  "open",
  "in_progress",
  "verified",
  "resolved",
  "rejected",
] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

export type PostAuthor = {
  name: string;
  username: string;
  initials: string;
  tint: string;
  avatarUrl: string | null;
};

export const AI_EVAL_STATUSES = [
  "none",
  "pending",
  "processing",
  "done",
  "failed",
] as const;
export type AiEvalStatus = (typeof AI_EVAL_STATUSES)[number];

export type PostLocation = {
  name: string;
  area: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
  distanceKm?: number;
};

export type CivicPost = {
  id: string;
  title: string;
  description: string;
  category: PostCategory;
  status: PostStatus;
  urgent: boolean;
  verified: boolean;
  author: PostAuthor;
  createdAt: string;
  timeAgo: string;
  createdLabel: string;
  images: string[];
  location: PostLocation;
  upvotes: number;
  confirms: number;
  comments: number;
  isCritical: boolean;
  criticalityScore: number;
  escalatedAt: string | null;
  realnessScore: number;
  aiRealnessScore: number;
  aiEvalStatus: AiEvalStatus;
  aiEvalReason: string;
  fixedVotes: number;
  isFixed: boolean;
  isOwner: boolean;
  viewerUpvoted: boolean;
  viewerConfirmed: boolean;
  viewerFixed: boolean;
  resolvedAt: string | null;
};

export type ReportComment = {
  id: string;
  body: string;
  createdAt: string;
  timeAgo: string;
  author: PostAuthor;
};

export type ActivityType =
  | "created"
  | "upvoted"
  | "confirmed"
  | "commented"
  | "verified"
  | "status_changed"
  | "resolved"
  | "rejected";

export type ActivityEvent = {
  id: number;
  reportId: string;
  reportTitle: string;
  actorName: string;
  actorUsername: string;
  type: ActivityType;
  detail: string;
  createdAt: string;
  timeAgo: string;
};

export const STATUS_LABELS: Record<PostStatus, string> = {
  open: "Open",
  in_progress: "In Progress",
  verified: "Verified",
  resolved: "Resolved",
  rejected: "Rejected",
};

const AVATAR_TINTS = [
  "bg-slate-800",
  "bg-emerald-700",
  "bg-sky-800",
  "bg-amber-700",
  "bg-slate-700",
  "bg-emerald-800",
  "bg-rose-800",
  "bg-indigo-800",
];

function hashText(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return hash;
}

export function tintFor(value: string) {
  return AVATAR_TINTS[hashText(value) % AVATAR_TINTS.length];
}

export function initialsFor(name: string, fallback = "FN") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return fallback;
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function usernameFor(name: string, email: string, id: string) {
  const source = (name || email.split("@")[0] || "neighbour")
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, ".")
    .replace(/^\.+|\.+$/g, "");
  return source || `neighbour_${id.slice(0, 4)}`;
}

export function authorFromProfile(
  profile: { full_name?: string | null; username?: string | null } | null | undefined,
  fallbackId = "unknown",
  email = "",
) {
  const name = profile?.full_name?.trim() || "Neighbour";
  const username =
    profile?.username?.trim() || usernameFor(name, email, fallbackId);
  return {
    name,
    username,
    initials: initialsFor(name),
    tint: tintFor(username),
    avatarUrl: null,
  };
}

export function formatRelativeTime(iso: string, now = Date.now()) {
  const date = new Date(iso);
  const diffMs = Math.max(0, now - date.getTime());
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function formatDateTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const today = new Date();
  const isToday = date.toDateString() === today.toDateString();
  const time = date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
  if (isToday) return `Today, ${time}`;
  return `${date.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}, ${time}`;
}

/** Great-circle distance between two coordinates in kilometres. */
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
