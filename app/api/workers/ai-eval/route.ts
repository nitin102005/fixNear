import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/utils/admin";

const evaluationSchema = z.object({
  image_id: z.string(),
  matches_description: z.boolean(),
  detected_issue: z.string().min(1).max(300),
  criticality_score: z.number().min(0).max(100),
  severity_tier: z.enum(["low", "medium", "high", "critical"]),
  reasoning: z.string().min(1).max(1000),
});

const RUBRIC_PROMPT = `You are a civic-issue visual inspector for FixNear.
Analyze the attached photo alongside the citizen's report description.
Score criticality strictly using this rubric:
- 80 to 100 ("critical"): major water wastage, burst pipes, open manholes, live electrical hazards, collapsed roads, severe public safety risks.
- 45 to 75 ("high" or "medium"): moderate garbage dumps, broken streetlights on busy roads, overflowing drains, significant potholes.
- 10 to 35 ("low"): minor road digs, small litter, cosmetic damage, non-urgent wear.
- 0 ("low"): mismatched, unrelated, blurry/unusable, or fake image that does not match the description.

Return ONLY valid JSON with these exact keys:
{
  "image_id": "<provided image_id>",
  "matches_description": true | false,
  "detected_issue": "<short label>",
  "criticality_score": <integer 0-100>,
  "severity_tier": "low" | "medium" | "high" | "critical",
  "reasoning": "<concise 1-2 sentence explanation>"
}`;

type GeminiResponse = {
  candidates?: {
    content?: {
      parts?: { text?: string }[];
    };
  }[];
};

async function evaluateImageWithGemini(params: {
  apiKey: string;
  imageId: string;
  imageUrl: string;
  description: string;
}) {
  const imageResponse = await fetch(params.imageUrl);
  if (!imageResponse.ok) {
    throw new Error(`Failed to fetch image (${imageResponse.status})`);
  }

  const contentType = imageResponse.headers.get("content-type") || "image/webp";
  const bytes = Buffer.from(await imageResponse.arrayBuffer());
  const base64Data = bytes.toString("base64");

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(params.apiKey)}`;
  const geminiRes = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: `${RUBRIC_PROMPT}\n\nimage_id: ${params.imageId}\nreport_description: ${params.description}`,
            },
            {
              inline_data: {
                mime_type: contentType.split(";")[0],
                data: base64Data,
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    }),
  });

  if (!geminiRes.ok) {
    const errText = await geminiRes.text();
    throw new Error(`Gemini API error (${geminiRes.status}): ${errText.slice(0, 240)}`);
  }

  const payload = (await geminiRes.json()) as GeminiResponse;
  const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  if (!rawText) {
    throw new Error("Gemini returned an empty response.");
  }

  const parsedJson = JSON.parse(rawText) as unknown;
  const validated = evaluationSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new Error(`Gemini JSON validation failed: ${validated.error.message}`);
  }

  return {
    result: {
      ...validated.data,
      image_id: params.imageId,
      criticality_score: Math.round(validated.data.criticality_score),
    },
    raw: parsedJson,
  };
}

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ ok: false, message: "Unauthorized." }, { status: 401 });
  }

  const geminiApiKey = process.env.GEMINI_API_KEY;
  if (!geminiApiKey) {
    return NextResponse.json(
      { ok: false, message: "GEMINI_API_KEY is not configured." },
      { status: 500 },
    );
  }

  const adminSupabase = createAdminClient();
  if (!adminSupabase) {
    return NextResponse.json(
      { ok: false, message: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 500 },
    );
  }

  const { data: jobs, error: queueError } = await adminSupabase
    .from("ai_eval_queue")
    .select("id, report_id, attempts")
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .limit(3);

  if (queueError) {
    return NextResponse.json(
      { ok: false, message: queueError.message },
      { status: 500 },
    );
  }

  if (!jobs?.length) {
    return NextResponse.json({ ok: true, processed: 0, results: [] });
  }

  const summary: { reportId: string; status: "done" | "failed"; score?: number; error?: string }[] = [];

  for (const job of jobs) {
    await adminSupabase
      .from("ai_eval_queue")
      .update({
        status: "processing",
        attempts: (job.attempts ?? 0) + 1,
        last_error: null,
      })
      .eq("id", job.id);

    try {
      const { data: report, error: reportError } = await adminSupabase
        .from("reports")
        .select("id, description, escalated_at, report_images ( id, url )")
        .eq("id", job.report_id)
        .single();

      if (reportError || !report) {
        throw new Error(reportError?.message || "Report not found.");
      }

      const images = (report.report_images ?? []) as { id: string; url: string }[];
      if (!images.length) {
        throw new Error("No report images found to evaluate.");
      }

      let maxScore = 0;
      for (const image of images) {
        const { result, raw } = await evaluateImageWithGemini({
          apiKey: geminiApiKey,
          imageId: image.id,
          imageUrl: image.url,
          description: report.description,
        });

        await adminSupabase.from("ai_evaluations").insert({
          report_id: report.id,
          image_id: image.id,
          matches_description: result.matches_description,
          detected_issue: result.detected_issue,
          criticality_score: result.criticality_score,
          severity_tier: result.severity_tier,
          reasoning: result.reasoning,
          raw_response: raw,
        });

        if (result.criticality_score > maxScore) {
          maxScore = result.criticality_score;
        }
      }

      const shouldEscalate = maxScore >= 80;
      await adminSupabase
        .from("reports")
        .update({
          criticality_score: maxScore,
          ...(shouldEscalate
            ? {
                is_critical: true,
                escalated_at: report.escalated_at ?? new Date().toISOString(),
              }
            : {}),
        })
        .eq("id", report.id);

      await adminSupabase
        .from("ai_eval_queue")
        .update({
          status: "done",
          processed_at: new Date().toISOString(),
          last_error: null,
        })
        .eq("id", job.id);

      summary.push({ reportId: report.id, status: "done", score: maxScore });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown worker error.";
      await adminSupabase
        .from("ai_eval_queue")
        .update({
          status: "failed",
          processed_at: new Date().toISOString(),
          last_error: message.slice(0, 1000),
        })
        .eq("id", job.id);

      summary.push({ reportId: job.report_id, status: "failed", error: message });
    }
  }

  return NextResponse.json({
    ok: true,
    processed: summary.length,
    results: summary,
  });
}
