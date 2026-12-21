import { z } from "zod";

export const AI_BASE_REALNESS_SCORE = 60;
export const AI_WEB_EVIDENCE_BONUS = 15;
export const AI_MAX_REALNESS_SCORE = 75;

export type AiImageSignals = {
  matchesCategory: boolean;
  matchesDescription: boolean;
  isRealWorldScene: boolean;
  isDigitalScreen: boolean;
  suspicious: boolean;
};

/**
 * Deterministic server-side scoring. The AI only supplies visual signals;
 * the score is always calculated here. There is no web-search provider
 * configured in this project, so `evidenceSupportsIssue` is false unless a
 * future integration passes verified evidence.
 */
export function computeAiRealnessScore(
  signals: AiImageSignals,
  evidenceSupportsIssue = false,
) {
  let score = AI_BASE_REALNESS_SCORE;

  if (!signals.matchesCategory || !signals.matchesDescription) {
    score -= 30;
  }
  if (!signals.isRealWorldScene) {
    score -= 35;
  }
  if (signals.isDigitalScreen) {
    score -= 40;
  }
  if (signals.suspicious) {
    score -= 25;
  }
  if (evidenceSupportsIssue) {
    score += AI_WEB_EVIDENCE_BONUS;
  }

  return Math.max(0, Math.min(AI_MAX_REALNESS_SCORE, Math.round(score)));
}

export function severityTierFor(score: number) {
  if (score >= 80) return "critical" as const;
  if (score >= 45) return "high" as const;
  if (score >= 25) return "medium" as const;
  return "low" as const;
}

const geminiEvaluationSchema = z.object({
  matches_category: z.boolean(),
  matches_description: z.boolean(),
  detected_issue: z.string().min(1).max(300),
  is_real_world_scene: z.boolean(),
  is_digital_screen: z.boolean(),
  suspicious: z.boolean(),
  criticality_score: z.number().min(0).max(100),
  severity_tier: z.enum(["low", "medium", "high", "critical"]),
  reasoning: z.string().min(1).max(1000),
});

export type GeminiImageEvaluation = z.infer<typeof geminiEvaluationSchema>;

const RUBRIC_PROMPT = `You are a civic-issue visual inspector for FixNear.
Analyze the attached photo against the citizen's report category, title, and description.
You are assessing visual evidence only. You cannot guarantee whether a photo is authentic.

Check carefully:
1. Does the photo match the selected report category and description?
2. Does it depict a real-world outdoor/indoor civic scene, or does it look like a photo of a digital screen, screenshot, or screen recording?
3. Is it irrelevant, suspicious, reused, staged, watermarked, blurry, or digitally manipulated?

Score criticality strictly using this rubric:
- 80 to 100 ("critical"): major water wastage, burst pipes, open manholes, live electrical hazards, collapsed roads, severe public safety risks.
- 45 to 75 ("high" or "medium"): moderate garbage dumps, broken streetlights on busy roads, overflowing drains, significant potholes.
- 25 to 44 ("medium" or "low"): smaller hazards or partially blocked civic issues.
- 10 to 24 ("low"): minor road digs, small litter, cosmetic damage, non-urgent wear.
- 0 ("low"): mismatched, unrelated, blurry/unusable, or fake image that does not match the description.

Return ONLY valid JSON with these exact keys:
{
  "matches_category": true | false,
  "matches_description": true | false,
  "detected_issue": "<short label>",
  "is_real_world_scene": true | false,
  "is_digital_screen": true | false,
  "suspicious": true | false,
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

function extractJsonObject(rawText: string) {
  const trimmed = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return trimmed;
  return trimmed.slice(start, end + 1);
}

export async function requestGeminiImageEvaluation(params: {
  apiKey: string;
  imageId: string;
  imageUrl: string;
  category: string;
  title: string;
  description: string;
}): Promise<{ result: GeminiImageEvaluation; raw: unknown }> {
  const imageResponse = await fetch(params.imageUrl, {
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  if (!imageResponse.ok) {
    throw new Error(`Failed to fetch report image (${imageResponse.status})`);
  }

  const contentType = imageResponse.headers.get("content-type") || "image/webp";
  if (!contentType.toLowerCase().startsWith("image/")) {
    throw new Error("Report attachment is not an image.");
  }

  const bytes = Buffer.from(await imageResponse.arrayBuffer());
  if (!bytes.length || bytes.length > 10 * 1024 * 1024) {
    throw new Error("Report image is empty or too large for AI review.");
  }
  const base64Data = bytes.toString("base64");

  const configuredModel = process.env.GEMINI_MODEL?.trim();
  const models = configuredModel
    ? [configuredModel]
    : ["gemini-3.5-flash-lite", "gemini-flash-lite-latest"];
  const requestBody = JSON.stringify({
    contents: [
      {
        parts: [
          {
            text: `${RUBRIC_PROMPT}\n\nimage_id: ${params.imageId}\nreport_category: ${params.category}\nreport_title: ${params.title}\nreport_description: ${params.description}`,
          },
          {
            inline_data: {
              mime_type: contentType.split(";")[0] || "image/webp",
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
  });

  let lastError: Error | null = null;

  for (let index = 0; index < models.length; index += 1) {
    const model = models[index];
    const isLastModel = index === models.length - 1;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(params.apiKey)}`;
    const geminiRes = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(45_000),
      body: requestBody,
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      const error = new Error(`Gemini API error (${geminiRes.status}): ${errText.slice(0, 240)}`);
      lastError = error;
      const retryableStatus = [404, 408, 429, 500, 502, 503, 504].includes(geminiRes.status);
      if (!isLastModel && retryableStatus) {
        continue;
      }
      throw error;
    }

    const payload = (await geminiRes.json()) as GeminiResponse;
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    if (!rawText.trim()) {
      throw new Error("Gemini returned an empty response.");
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(extractJsonObject(rawText));
    } catch {
      throw new Error("Gemini returned invalid JSON.");
    }

    const validated = geminiEvaluationSchema.safeParse(parsedJson);
    if (!validated.success) {
      throw new Error(`Gemini response failed validation: ${validated.error.message}`);
    }

    return { result: validated.data, raw: parsedJson };
  }

  throw lastError ?? new Error("Gemini evaluation failed.");
}
