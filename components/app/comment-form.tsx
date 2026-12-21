"use client";

import { useState, type FormEvent } from "react";
import { Send } from "lucide-react";
import { addCommentAction } from "@/app/actions/reports";
import type { ReportComment } from "@/lib/data/posts";

export function CommentForm({
  reportId,
  onCommentAdded,
}: {
  reportId: string;
  onCommentAdded?: (comment: ReportComment) => void;
}) {
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError("");

    if (!body.trim()) {
      setError("Write a comment first.");
      return;
    }

    setSubmitting(true);
    const result = await addCommentAction(reportId, body);
    setSubmitting(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    setBody("");
    if (result.comment) {
      onCommentAdded?.(result.comment);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2">
      <label className="sr-only" htmlFor="report-comment">
        Add a comment
      </label>
      <textarea
        id="report-comment"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={3}
        maxLength={2000}
        placeholder="Share an update, confirm details, or ask a question…"
        className="w-full resize-none rounded-2xl border border-slate-200 bg-white/85 px-3.5 py-2.5 text-sm leading-6 text-slate-900 outline-none ring-emerald-500/25 transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4"
      />
      {error ? (
        <p role="alert" className="text-xs font-medium text-[#DC2626]">
          {error}
        </p>
      ) : null}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#1E293B] px-5 text-sm font-semibold text-white transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-slate-900/20 disabled:opacity-70"
        >
          <Send className="h-4 w-4" />
          {submitting ? "Posting…" : "Post comment"}
        </button>
      </div>
    </form>
  );
}
