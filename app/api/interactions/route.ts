import { NextResponse } from "next/server";
import { z } from "zod";
import {
  isMissingCriticalColumnError,
  isMissingSchemaError,
  isUuid,
  SCHEMA_SETUP_MESSAGE,
} from "@/lib/data/reports";
import { createClient } from "@/utils/server";

const interactionSchema = z.object({
  reportId: z.string().min(1),
  action: z.enum(["upvote", "confirm", "resolve"]),
  desiredActive: z.boolean().optional(),
});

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

      const { data: reportRow, error: reportError } = await supabase
        .from("reports")
        .select("upvotes_count, is_critical, escalated_at")
        .eq("id", reportId)
        .maybeSingle();

      if (reportError && isMissingCriticalColumnError(reportError)) {
        const { data: fallbackRow } = await supabase
          .from("reports")
          .select("upvotes_count")
          .eq("id", reportId)
          .maybeSingle();
        return NextResponse.json({
          ok: true,
          active: desiredActive,
          count: fallbackRow?.upvotes_count ?? 0,
          isCritical: false,
        });
      }

      return NextResponse.json({
        ok: true,
        active: desiredActive,
        count: reportRow?.upvotes_count ?? 0,
        isCritical: Boolean(reportRow?.is_critical),
      });
    }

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
    return NextResponse.json({
      ok: true,
      active: row?.active,
      count: row?.upvotes_count,
    });
  }

  if (action === "confirm") {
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

      const { data: reportRow } = await supabase
        .from("reports")
        .select("confirmations_count, verified, status")
        .eq("id", reportId)
        .maybeSingle();

      return NextResponse.json({
        ok: true,
        active: desiredActive,
        count: reportRow?.confirmations_count ?? 0,
        verified: Boolean(reportRow?.verified),
        status: reportRow?.status,
      });
    }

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
    return NextResponse.json({
      ok: true,
      active: row?.active,
      count: row?.confirmations_count,
      verified: row?.verified,
      status: row?.status,
    });
  }

  const { data, error } = await supabase.rpc("mark_report_resolved", {
    p_report_id: reportId,
  });

  if (error) {
    return NextResponse.json(
      {
        ok: false,
        message: isMissingSchemaError(error)
          ? SCHEMA_SETUP_MESSAGE
          : "This report could not be marked fixed.",
      },
      { status: 500 },
    );
  }

  const row = (Array.isArray(data) ? data[0] : data) as
    | { status: string; resolved_at: string }
    | undefined;
  return NextResponse.json({
    ok: true,
    status: row?.status ?? "resolved",
    verified: true,
  });
}
