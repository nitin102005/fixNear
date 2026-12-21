import { NextResponse } from "next/server";
import { processAiEvalQueue } from "@/lib/ai/eval-queue";

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ ok: false, message: "Unauthorized." }, { status: 401 });
  }

  if (!process.env.GEMINI_API_KEY) {
    return NextResponse.json(
      { ok: false, message: "GEMINI_API_KEY is not configured." },
      { status: 500 },
    );
  }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    return NextResponse.json(
      { ok: false, message: "SUPABASE_SERVICE_ROLE_KEY is not configured." },
      { status: 500 },
    );
  }

  const summary = await processAiEvalQueue({ limit: 3 });
  if (!summary.ok) {
    return NextResponse.json(
      { ok: false, message: summary.message ?? "AI evaluation queue could not be processed." },
      { status: 500 },
    );
  }

  return NextResponse.json({
    ok: true,
    processed: summary.processed,
    results: summary.results,
  });
}
