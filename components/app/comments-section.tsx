"use client";

import { useState } from "react";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { CommentForm } from "@/components/app/comment-form";
import type { ReportComment } from "@/lib/data/posts";

export function CommentsSection({
  reportId,
  initialComments,
}: {
  reportId: string;
  initialComments: ReportComment[];
}) {
  const [comments, setComments] = useState<ReportComment[]>(initialComments);

  return (
    <section
      id="comments"
      className="rounded-3xl border border-slate-200/80 bg-white/75 p-5 shadow-sm shadow-slate-900/5 backdrop-blur-md"
    >
      <div className="flex items-center gap-2">
        <MessageCircle className="h-4 w-4 text-slate-500" />
        <h2 className="text-base font-semibold tracking-tight text-slate-900">
          Comments ({comments.length})
        </h2>
      </div>

      {comments.length ? (
        <div className="mt-4 flex flex-col gap-3">
          {comments.map((comment) => (
            <div
              key={comment.id}
              className="rounded-2xl border border-slate-200/70 bg-slate-50/70 p-3.5"
            >
              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold text-white ${comment.author.tint}`}
                >
                  {comment.author.initials}
                </span>
                <div>
                  <p className="text-sm font-medium text-slate-800">{comment.author.name}</p>
                  <p className="text-[11px] text-slate-500">
                    @{comment.author.username} · {comment.timeAgo}
                  </p>
                </div>
              </div>
              <p className="mt-2.5 whitespace-pre-line text-sm leading-6 text-slate-600">
                {comment.body}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm leading-6 text-slate-600">
          No comments yet. Be the first neighbour to add an update.
        </p>
      )}

      <CommentForm
        reportId={reportId}
        onCommentAdded={(nextComment) =>
          setComments((current) => [...current, nextComment])
        }
      />

      <Link
        href="/report"
        className="mt-4 inline-flex h-10 items-center justify-center rounded-full border border-slate-200 bg-white/85 px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-white"
      >
        Add a report nearby
      </Link>
    </section>
  );
}
