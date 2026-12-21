import { NextResponse } from "next/server";
import { z } from "zod";
import {
  isMissingReportFeatureColumnError,
  isMissingSchemaError,
  isUuid,
  SCHEMA_SETUP_MESSAGE,
} from "@/lib/data/reports";
import {
  mapReportTrust,
  REPORT_TRUST_COLUMNS,
  type ReportTrustRow,
} from "@/lib/data/report-trust";
import { createClient } from "@/utils/server";

const interactionSchema = z.object({
  reportId: z.string().min(1),
  action: z.enum(["upvote", "confirm", "fixed", "resolve"]),
  desiredActive: z.boolean().optional(),
});

type ServerClient = Awaited<ReturnType<typeof createClient>>;

async function loadReportTrust(supabase: ServerClient, reportId: string) {
  let result = await supabase
    .from("reports")
    .select(REPORT_TRUST_COLUMNS)
    .eq("id", reportId)
    .maybeSingle();

  if (result.error && isMissingReportFeatureColumnError(result.error)) {
    result = (await supabase
      .from("reports")
      .select(
        "verified, status, upvotes_count, confirmations_count, is_critical, escalated_at, criticality_score",
      )
      .eq("id", reportId)
      .maybeSingle()) as unknown as typeof result;
  }

  // Older setups may not have run 002_system_upgrades.sql either.
  if (result.error) {
    result = (await supabase
      .from("reports")
      .select("verified, status, upvotes_count, confirmations_count")
      .eq("id", reportId)
      .maybeSingle()) as unknown as typeof result;
  }

  if (result.error) return null;
  return mapReportTrust((result.data ?? {}) as ReportTrustRow);
}

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = interactionSchema.safeParse(rawBody);
  if (!parsed.success || !isUuid(parsed.data.reportId)) {
    return NextResponse.json({ ok: false, message: "Invalid interaction request." }, { status: 400 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ ok: false, message: "Not authenticated." }, { status: 401 });
  }

  const { reportId, action, desiredActive } = parsed.data;

  if (action === "upvote") {
    let active: boolean | undefined = desiredActive;

    if (typeof desiredActive === "boolean") {
      const mutation = desiredActive
        ? await supabase
            .from("report_upvotes")
            .upsert(
              { report_id: reportId, user_id: user.id },
              { onConflict: "report_id,user_id", ignoreDuplicates: true },
            )
        : await supabase
            .from("report_upvotes")
            .delete()
            .eq("report_id", reportId)
            .eq("user_id", user.id);

      if (mutation.error) {
        return NextResponse.json(
          {
            ok: false,
            message: isMissingSchemaError(mutation.error)
              ? SCHEMA_SETUP_MESSAGE
              : "Your upvote could not be saved.",
          },
          { status: 500 },
        );
      }
    } else {
      const { data, error } = await supabase.rpc("toggle_report_upvote", {
        p_report_id: reportId,
      });
      if (error) {
        return NextResponse.json(
          {
            ok: false,
            message: isMissingSchemaError(error)
              ? SCHEMA_SETUP_MESSAGE
              : "Your upvote could not be saved.",
          },
          { status: 500 },
        );
      }
      const row = (Array.isArray(data) ? data[0] : data) as
        | { active: boolean; upvotes_count: number }
        | undefined;
      active = row?.active;
    }

    const trust = await loadReportTrust(supabase, reportId);
    if (!trust) {
      return NextResponse.json(
        { ok: false, message: "Your upvote was saved, but the report could not be refreshed." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      active: typeof active === "boolean" ? active : undefined,
      count: trust.upvotes,
      isCritical: trust.isCritical,
      realnessScore: trust.realnessScore,
      aiRealnessScore: trust.aiRealnessScore,
      aiEvalStatus: trust.aiEvalStatus,
      aiEvalReason: trust.aiEvalReason,
      verified: trust.verified,
      status: trust.status,
      fixedVotes: trust.fixedVotes,
      isFixed: trust.isFixed,
    });
  }

  if (action === "confirm") {
    let active: boolean | undefined = desiredActive;

    if (typeof desiredActive === "boolean") {
      const mutation = desiredActive
        ? await supabase
            .from("report_confirmations")
            .upsert(
              { report_id: reportId, user_id: user.id },
              { onConflict: "report_id,user_id", ignoreDuplicates: true },
            )
        : await supabase
            .from("report_confirmations")
            .delete()
            .eq("report_id", reportId)
            .eq("user_id", user.id);

      if (mutation.error) {
        return NextResponse.json(
          {
            ok: false,
            message: isMissingSchemaError(mutation.error)
              ? SCHEMA_SETUP_MESSAGE
              : "Your confirmation could not be saved.",
          },
          { status: 500 },
        );
      }
    } else {
      const { data, error } = await supabase.rpc("toggle_report_confirmation", {
        p_report_id: reportId,
      });
      if (error) {
        return NextResponse.json(
          {
            ok: false,
            message: isMissingSchemaError(error)
              ? SCHEMA_SETUP_MESSAGE
              : "Your confirmation could not be saved.",
          },
          { status: 500 },
        );
      }
      const row = (Array.isArray(data) ? data[0] : data) as
        | {
            active: boolean;
            confirmations_count: number;
            verified: boolean;
            status: string;
          }
        | undefined;
      active = row?.active;
    }

    const trust = await loadReportTrust(supabase, reportId);
    if (!trust) {
      return NextResponse.json(
        { ok: false, message: "Your confirmation was saved, but the report could not be refreshed." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ok: true,
      active: typeof active === "boolean" ? active : undefined,
      count: trust.confirms,
      verified: trust.verified,
      status: trust.status,
      realnessScore: trust.realnessScore,
      aiRealnessScore: trust.aiRealnessScore,
      aiEvalStatus: trust.aiEvalStatus,
      aiEvalReason: trust.aiEvalReason,
      fixedVotes: trust.fixedVotes,
      isFixed: trust.isFixed,
    });
  }

  // "fixed" (and legacy "resolve") counts unique community "Mark as Fixed"
  // votes server-side. Ten unique votes switch the report to resolved.
  let active: boolean | undefined = desiredActive;

  if (typeof desiredActive === "boolean") {
    const mutation = desiredActive
      ? await supabase
          .from("report_fixed_votes")
          .upsert(
            { report_id: reportId, user_id: user.id },
            { onConflict: "report_id,user_id", ignoreDuplicates: true },
          )
      : await supabase
          .from("report_fixed_votes")
          .delete()
          .eq("report_id", reportId)
          .eq("user_id", user.id);

    if (mutation.error) {
      return NextResponse.json(
        {
          ok: false,
          message: isMissingSchemaError(mutation.error)
            ? SCHEMA_SETUP_MESSAGE
            : "Your fixed vote could not be saved.",
        },
        { status: 500 },
      );
    }
  } else {
    const { data, error } = await supabase.rpc("toggle_report_fixed_vote", {
      p_report_id: reportId,
    });

    if (error) {
      return NextResponse.json(
        {
          ok: false,
          message: isMissingSchemaError(error)
            ? SCHEMA_SETUP_MESSAGE
            : error.message || "This report could not be marked fixed.",
        },
        { status: 500 },
      );
    }

    const row = (Array.isArray(data) ? data[0] : data) as
      | { active: boolean; fixed_votes_count: number; fixed: boolean; status: string }
      | undefined;
    active = row?.active;
  }

  const trust = await loadReportTrust(supabase, reportId);
  if (!trust) {
    return NextResponse.json(
      {
        ok: false,
        message: "Your fixed vote was saved, but the report could not be refreshed.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    active: typeof active === "boolean" ? active : undefined,
    count: trust.fixedVotes,
    fixedVotes: trust.fixedVotes,
    isFixed: trust.isFixed,
    status: trust.status,
    verified: trust.verified,
    upvotes: trust.upvotes,
    confirms: trust.confirms,
    isCritical: trust.isCritical,
    realnessScore: trust.realnessScore,
    aiRealnessScore: trust.aiRealnessScore,
    aiEvalStatus: trust.aiEvalStatus,
    aiEvalReason: trust.aiEvalReason,
  });
}
