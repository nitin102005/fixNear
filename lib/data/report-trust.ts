import {
  AI_EVAL_STATUSES,
  POST_STATUSES,
  type AiEvalStatus,
  type PostStatus,
} from "@/lib/data/posts";

export const REPORT_TRUST_COLUMNS =
  "realness_score, ai_realness_score, ai_eval_status, ai_eval_reason, verified, status, fixed_votes_count, fixed_at, upvotes_count, confirmations_count, is_critical, escalated_at, criticality_score";

export type ReportTrustRow = {
  realness_score?: number | null;
  ai_realness_score?: number | null;
  ai_eval_status?: string | null;
  ai_eval_reason?: string | null;
  verified?: boolean | null;
  status?: string | null;
  fixed_votes_count?: number | null;
  fixed_at?: string | null;
  upvotes_count?: number | null;
  confirmations_count?: number | null;
  is_critical?: boolean | null;
  escalated_at?: string | null;
  criticality_score?: number | null;
};

export type ReportTrust = {
  realnessScore: number;
  aiRealnessScore: number;
  aiEvalStatus: AiEvalStatus;
  aiEvalReason: string;
  verified: boolean;
  status: PostStatus;
  fixedVotes: number;
  isFixed: boolean;
  upvotes: number;
  confirms: number;
  isCritical: boolean;
  escalatedAt: string | null;
  criticalityScore: number;
};

export function normalizeAiEvalStatus(value: string | null | undefined): AiEvalStatus {
  return (AI_EVAL_STATUSES as readonly string[]).includes(value ?? "")
    ? (value as AiEvalStatus)
    : "none";
}

export function normalizePostStatus(value: string | null | undefined): PostStatus {
  return (POST_STATUSES as readonly string[]).includes(value ?? "")
    ? (value as PostStatus)
    : "open";
}

/** Maps server-computed trust fields to a UI-safe shape. Never accepts client scores. */
export function mapReportTrust(row: ReportTrustRow): ReportTrust {
  const status = normalizePostStatus(row.status);
  const verified = Boolean(row.verified);
  const aiRealnessScore = Math.max(0, Math.min(100, row.ai_realness_score ?? 0));
  return {
    realnessScore: verified
      ? 100
      : Math.max(0, Math.min(100, row.realness_score ?? aiRealnessScore)),
    aiRealnessScore,
    aiEvalStatus: normalizeAiEvalStatus(row.ai_eval_status),
    aiEvalReason: row.ai_eval_reason?.trim() ?? "",
    verified,
    status,
    fixedVotes: Math.max(0, row.fixed_votes_count ?? 0),
    isFixed: status === "resolved" || Boolean(row.fixed_at),
    upvotes: Math.max(0, row.upvotes_count ?? 0),
    confirms: Math.max(0, row.confirmations_count ?? 0),
    isCritical: Boolean(row.is_critical),
    escalatedAt: row.escalated_at ?? null,
    criticalityScore: Math.max(0, Math.min(100, row.criticality_score ?? 0)),
  };
}
