import {
  computeAiRealnessScore,
  requestGeminiImageEvaluation,
  type GeminiImageEvaluation,
} from "@/lib/ai/realness";
import { createAdminClient } from "@/utils/admin";

export type AiEvalJobResult = {
  reportId: string;
  status: "done" | "failed";
  score?: number;
  error?: string;
};

export type AiEvalQueueSummary = {
  ok: boolean;
  processed: number;
  results: AiEvalJobResult[];
  message?: string;
};

type ReportImageRow = { id: string; url: string; position: number | null };

type AiReportRow = {
  id: string;
  title: string;
  description: string;
  category: string;
  verified: boolean;
  criticality_score: number | null;
  is_critical: boolean | null;
  escalated_at: string | null;
  report_images?: ReportImageRow[] | null;
};

const AI_FAILURE_REASON = "AI review could not be completed. Community votes still count.";

function logError(prefix: string, error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[ai-eval] ${prefix}: ${message}`);
}

function isTransientAiError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    /Gemini API error \((408|429|500|502|503|504)\)/.test(message) ||
    /timeout|aborted|fetch failed/i.test(message)
  );
}

async function markReportFailed(
  adminSupabase: NonNullable<ReturnType<typeof createAdminClient>>,
  reportId: string,
) {
  await adminSupabase
    .from("reports")
    .update({
      ai_eval_status: "failed",
      ai_eval_reason: AI_FAILURE_REASON,
    })
    .eq("id", reportId);
}

/**
 * Processes pending AI evaluation jobs. Uses only server-side env vars
 * (SUPABASE_SERVICE_ROLE_KEY + GEMINI_API_KEY). Never call from the client.
 */
export async function processAiEvalQueue(options?: {
  limit?: number;
  reportIds?: string[];
}): Promise<AiEvalQueueSummary> {
  const adminSupabase = createAdminClient();
  if (!adminSupabase) {
    return {
      ok: false,
      processed: 0,
      results: [],
      message: "SUPABASE_SERVICE_ROLE_KEY is not configured.",
    };
  }

  const limit = Math.max(1, Math.min(10, options?.limit ?? 3));
  let pendingQuery = adminSupabase
    .from("ai_eval_queue")
    .select("id, report_id, attempts")
    .eq("status", "pending");

  if (options?.reportIds?.length) {
    pendingQuery = pendingQuery.in("report_id", options.reportIds);
  }

  const { data: pendingJobs, error: queueError } = await pendingQuery
    .order("created_at", { ascending: true })
    .limit(limit);

  if (queueError) {
    return { ok: false, processed: 0, results: [], message: queueError.message };
  }

  let jobs = pendingJobs ?? [];

  // Recover jobs left in "processing" by a crashed/timed-out worker.
  if (jobs.length < limit) {
    const staleBefore = new Date(Date.now() - 10 * 60 * 1000).toISOString();
    let staleQuery = adminSupabase
      .from("ai_eval_queue")
      .select("id, report_id, attempts")
      .eq("status", "processing")
      .lt("processed_at", staleBefore)
      .lt("attempts", 3);

    if (options?.reportIds?.length) {
      staleQuery = staleQuery.in("report_id", options.reportIds);
    }

    const { data: staleJobs } = await staleQuery
      .order("created_at", { ascending: true })
      .limit(limit - jobs.length);

    jobs = [...jobs, ...(staleJobs ?? [])];
  }

  if (!jobs.length) {
    return { ok: true, processed: 0, results: [] };
  }

  const geminiApiKey = process.env.GEMINI_API_KEY;

  if (!geminiApiKey) {
    const results: AiEvalJobResult[] = [];
    for (const job of jobs) {
      await adminSupabase
        .from("ai_eval_queue")
        .update({
          status: "failed",
          processed_at: new Date().toISOString(),
          last_error: "GEMINI_API_KEY is not configured.",
        })
        .eq("id", job.id);
      await markReportFailed(adminSupabase, job.report_id);
      results.push({
        reportId: job.report_id,
        status: "failed",
        error: "GEMINI_API_KEY is not configured.",
      });
    }
    return { ok: false, processed: results.length, results, message: "GEMINI_API_KEY is not configured." };
  }

  const results: AiEvalJobResult[] = [];

  for (const job of jobs) {
    await adminSupabase
      .from("ai_eval_queue")
      .update({
        status: "processing",
        attempts: (job.attempts ?? 0) + 1,
        last_error: null,
        processed_at: new Date().toISOString(),
      })
      .eq("id", job.id);

    try {
      const { error: processingError } = await adminSupabase
        .from("reports")
        .update({ ai_eval_status: "processing" })
        .eq("id", job.report_id);

      if (processingError) {
        throw new Error(processingError.message);
      }

      const { data: reportData, error: reportError } = await adminSupabase
        .from("reports")
        .select(
          "id, title, description, category, verified, criticality_score, is_critical, escalated_at, report_images ( id, url, position )",
        )
        .eq("id", job.report_id)
        .single();

      if (reportError || !reportData) {
        throw new Error(reportError?.message || "Report not found.");
      }

      const report = reportData as unknown as AiReportRow;
      const images = [...(report.report_images ?? [])]
        .filter((image) => Boolean(image.url))
        .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));

      if (!images.length) {
        throw new Error("No report images found to evaluate.");
      }

      type EvaluatedImage = {
        result: GeminiImageEvaluation;
        realnessScore: number;
      };

      const evaluated: EvaluatedImage[] = [];
      const imageErrors: string[] = [];

      for (const image of images) {
        try {
          let evaluation: Awaited<ReturnType<typeof requestGeminiImageEvaluation>> | null = null;
          let lastRequestError: unknown = null;

          for (let attempt = 1; attempt <= 2; attempt += 1) {
            try {
              evaluation = await requestGeminiImageEvaluation({
                apiKey: geminiApiKey,
                imageId: image.id,
                imageUrl: image.url,
                category: report.category,
                title: report.title,
                description: report.description,
              });
              break;
            } catch (error) {
              lastRequestError = error;
              if (attempt === 2 || !isTransientAiError(error)) {
                break;
              }
              await new Promise((resolve) => setTimeout(resolve, 1200));
            }
          }

          if (!evaluation) {
            throw lastRequestError instanceof Error
              ? lastRequestError
              : new Error("Gemini evaluation failed.");
          }

          const { result, raw } = evaluation;

          const realnessScore = computeAiRealnessScore({
            matchesCategory: result.matches_category,
            matchesDescription: result.matches_description,
            isRealWorldScene: result.is_real_world_scene,
            isDigitalScreen: result.is_digital_screen,
            suspicious: result.suspicious,
          });

          const criticalityScore = Math.round(result.criticality_score);

          const { error: evaluationError } = await adminSupabase
            .from("ai_evaluations")
            .insert({
              report_id: report.id,
              image_id: image.id,
              matches_description: result.matches_description,
              matches_category: result.matches_category,
              is_real_world_scene: result.is_real_world_scene,
              is_digital_screen: result.is_digital_screen,
              suspicious: result.suspicious,
              evidence_used: false,
              realness_score: realnessScore,
              detected_issue: result.detected_issue,
              criticality_score: criticalityScore,
              severity_tier: result.severity_tier,
              reasoning: result.reasoning,
              raw_response: raw,
            });

          if (evaluationError) {
            throw new Error(evaluationError.message);
          }

          evaluated.push({
            result: { ...result, criticality_score: criticalityScore },
            realnessScore,
          });
        } catch (error) {
          imageErrors.push(error instanceof Error ? error.message : "Image evaluation failed.");
        }
      }

      if (!evaluated.length) {
        throw new Error(imageErrors[0] || "All report images failed AI evaluation.");
      }

      const best = evaluated.reduce((current, candidate) =>
        candidate.realnessScore > current.realnessScore ? candidate : current,
      );
      const maxCriticality = evaluated.reduce(
        (max, item) => Math.max(max, Math.round(item.result.criticality_score)),
        0,
      );
      const aiRealnessScore = best.realnessScore;
      const bestReason = best.result.reasoning.trim().slice(0, 1000);
      const shouldEscalate = maxCriticality >= 80;

      const { error: updateError } = await adminSupabase
        .from("reports")
        .update({
          ai_realness_score: aiRealnessScore,
          realness_score: report.verified ? 100 : aiRealnessScore,
          ai_eval_status: "done",
          ai_eval_reason: bestReason,
          criticality_score: maxCriticality,
          ...(shouldEscalate
            ? {
                is_critical: true,
                escalated_at: report.escalated_at ?? new Date().toISOString(),
              }
            : {}),
        })
        .eq("id", report.id);

      if (updateError) {
        throw new Error(updateError.message);
      }

      // Re-run the server-side community calculation so verified reports stay
      // at 100% realness even if votes changed while AI was working.
      const { error: recalcError } = await adminSupabase.rpc(
        "recalculate_report_community",
        { p_report_id: report.id },
      );

      if (recalcError) {
        const { data: refreshed } = await adminSupabase
          .from("reports")
          .select("verified")
          .eq("id", report.id)
          .maybeSingle();
        const isVerified = Boolean((refreshed as { verified?: boolean } | null)?.verified);
        await adminSupabase
          .from("reports")
          .update({ realness_score: isVerified ? 100 : aiRealnessScore })
          .eq("id", report.id);
      }

      const { error: queueUpdateError } = await adminSupabase
        .from("ai_eval_queue")
        .update({
          status: "done",
          processed_at: new Date().toISOString(),
          last_error: null,
        })
        .eq("id", job.id);

      if (queueUpdateError) {
        throw new Error(queueUpdateError.message);
      }

      results.push({ reportId: report.id, status: "done", score: aiRealnessScore });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown worker error.";
      logError(`report ${job.report_id} failed`, error);

      await adminSupabase
        .from("ai_eval_queue")
        .update({
          status: "failed",
          processed_at: new Date().toISOString(),
          last_error: message.slice(0, 1000),
        })
        .eq("id", job.id);

      await markReportFailed(adminSupabase, job.report_id);
      results.push({ reportId: job.report_id, status: "failed", error: message });
    }
  }

  return { ok: true, processed: results.length, results };
}
