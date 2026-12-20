import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Activity, CheckCircle2, MessageCircle, Navigation, ShieldCheck, Wrench } from "lucide-react";
import { SubpageShell } from "@/components/app/subpage-shell";
import { CommentForm } from "@/components/app/comment-form";
import { PostCard } from "@/components/dashboard/post-card";
import { CivicMap } from "@/components/map/civic-map";
import { requireAccount } from "@/lib/auth/session";
import { getReportDetail } from "@/lib/data/reports";
import type { ActivityEvent } from "@/lib/data/posts";

const TIMELINE_TITLES: Record<string, string> = {
  created: "Report submitted",
  confirmed: "Marked as seen by a neighbour",
  verified: "Community verified",
  resolved: "Marked as fixed",
  rejected: "Report rejected",
  status_changed: "Status updated",
  upvoted: "Upvoted report",
};

function timelineStyle(type: string) {
  if (type === "resolved" || type === "verified") {
    return { icon: CheckCircle2, className: "bg-emerald-600 text-white" };
  }
  if (type === "rejected") {
    return { icon: Activity, className: "bg-red-600 text-white" };
  }
  if (type === "status_changed") {
    return { icon: Wrench, className: "bg-[#1E293B] text-white" };
  }
  return { icon: ShieldCheck, className: "bg-emerald-600 text-white" };
}

function timelineText(event: ActivityEvent) {
  if (event.type === "confirmed") {
    return `${event.actorName} marked this issue as seen`;
  }
  if (event.type === "commented") {
    return `${event.actorName} commented`;
  }
  if (event.type === "upvoted") {
    return `${event.actorName} upvoted this report`;
  }
  if (event.type === "status_changed") {
    return event.detail || "Status updated";
  }
  return TIMELINE_TITLES[event.type] ?? "Update";
}

async function PostDetailScreen({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const account = await requireAccount(`/post/${id}`);
  const { report: post, comments, events, error } = await getReportDetail(id);

  if (!post) {
    if (error) {
      return (
        <SubpageShell
          account={account}
          title="Report details"
          description="We could not load this report."
        >
          <p
            role="alert"
            className="rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm leading-6 text-amber-950"
          >
            {error}
          </p>
        </SubpageShell>
      );
    }
    notFound();
  }

  const timeline = events.filter((event) => event.type !== "commented");
  const hasExactLocation =
    Number.isFinite(post.location.lat) &&
    Number.isFinite(post.location.lng) &&
    !(post.location.lat === 0 && post.location.lng === 0);
  const mapLat = post.location.lat;
  const mapLng = post.location.lng;
  const directionsUrl = `https://www.openstreetmap.org/directions?to=${mapLat}%2C${mapLng}`;

  return (
    <SubpageShell
      account={account}
      title="Report details"
      description={`Posted by @${post.author.username} · ${post.createdLabel}`}
    >
      <div className="flex flex-col gap-5">
        <PostCard post={post} expanded />

        {hasExactLocation ? (
          <section className="rounded-3xl border border-slate-200/80 bg-white/75 p-5 shadow-sm shadow-slate-900/5 backdrop-blur-md">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-semibold tracking-tight text-slate-900">
                  Exact location
                </h2>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  {post.location.name}
                  {post.location.area ? ` · ${post.location.area}` : ""}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                  {mapLat.toFixed(5)}, {mapLng.toFixed(5)}
                </p>
              </div>
              <a
                href={directionsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white/85 px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
              >
                <Navigation className="h-3.5 w-3.5 text-[#059669]" />
                Directions
              </a>
            </div>
            <div className="mt-4">
              <CivicMap
                points={[
                  {
                    id: post.id,
                    lat: mapLat,
                    lng: mapLng,
                    title: post.title,
                    subtitle: post.location.name,
                    status: post.status,
                    urgent: post.urgent,
                  },
                ]}
                center={[mapLat, mapLng]}
                zoom={16}
                className="h-56 sm:h-64"
                ariaLabel={`Map showing the exact location of ${post.title}`}
              />
            </div>
          </section>
        ) : null}

        <section className="rounded-3xl border border-slate-200/80 bg-white/75 p-5 shadow-sm shadow-slate-900/5 backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold tracking-tight text-slate-900">
              Verification timeline
            </h2>
            {post.verified ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-[#059669]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Community verified
              </span>
            ) : null}
          </div>
          {timeline.length ? (
            <ol className="mt-4 space-y-4">
              {timeline.map((event) => {
                const { icon: Icon, className } = timelineStyle(event.type);
                return (
                  <li key={event.id} className="flex gap-3">
                    <span
                      className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${className}`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <p className="text-sm font-medium text-slate-800">
                        {timelineText(event)}
                      </p>
                      <p className="text-xs leading-5 text-slate-500">
                        {event.timeAgo}
                        {event.detail ? ` · ${event.detail}` : ""}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="mt-4 text-sm leading-6 text-slate-600">
              No timeline updates yet. {post.confirms} neighbours have marked this as seen and{" "}
              {post.upvotes} upvoted it.
            </p>
          )}
        </section>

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
                      <p className="text-sm font-medium text-slate-800">
                        {comment.author.name}
                      </p>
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

          <CommentForm reportId={post.id} />

          <Link
            href="/report"
            className="mt-4 inline-flex h-10 items-center justify-center rounded-full border border-slate-200 bg-white/85 px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-white"
          >
            Add a report nearby
          </Link>
        </section>
      </div>
    </SubpageShell>
  );
}

export default function PostDetailPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center px-4">
          <p className="rounded-full border border-slate-200 bg-white/75 px-4 py-2 text-sm text-slate-500 backdrop-blur-md">
            Loading report…
          </p>
        </main>
      }
    >
      <PostDetailScreen params={params} />
    </Suspense>
  );
}
