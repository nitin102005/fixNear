import { NextResponse } from "next/server";
import { isMissingReportFeatureColumnError, isUuid } from "@/lib/data/reports";
import {
  mapReportTrust,
  REPORT_TRUST_COLUMNS,
  type ReportTrustRow,
} from "@/lib/data/report-trust";
import { createClient } from "@/utils/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!isUuid(id)) {
    return NextResponse.json({ ok: false, message: "Report not found." }, { status: 404 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ ok: false, message: "Not authenticated." }, { status: 401 });
  }

  let result = await supabase
    .from("reports")
    .select(REPORT_TRUST_COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (result.error && isMissingReportFeatureColumnError(result.error)) {
    result = (await supabase
      .from("reports")
      .select(
        "verified, status, upvotes_count, confirmations_count, is_critical, escalated_at, criticality_score",
      )
      .eq("id", id)
      .maybeSingle()) as unknown as typeof result;
  }

  if (result.error) {
    result = (await supabase
      .from("reports")
      .select("verified, status, upvotes_count, confirmations_count")
      .eq("id", id)
      .maybeSingle()) as unknown as typeof result;
  }

  if (result.error) {
    return NextResponse.json(
      { ok: false, message: "Report status could not be refreshed." },
      { status: 500 },
    );
  }

  if (!result.data) {
    return NextResponse.json({ ok: false, message: "Report not found." }, { status: 404 });
  }

  const trust = mapReportTrust(result.data as ReportTrustRow);
  return NextResponse.json({
    ok: true,
    ...trust,
  });
}
