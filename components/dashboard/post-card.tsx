"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  markResolvedAction,
  toggleConfirmAction,
  toggleUpvoteAction,
} from "@/app/actions/reports";
import {
  BadgeCheck,
  CheckCircle2,
  Clock,
  MessageCircle,
  Navigation,
  ShieldCheck,
  ThumbsUp,
  Wrench,
} from "lucide-react";
import { STATUS_LABELS, type CivicPost, type PostStatus } from "@/lib/data/posts";

const STATUS_STYLES: Record<PostStatus, string> = {
  open: "border-slate-200 bg-slate-100 text-slate-700",
  in_progress: "border-slate-700 bg-[#1E293B] text-white",
  verified: "border-emerald-200 bg-emerald-50 text-[#059669]",
  resolved: "border-emerald-600 bg-[#059669] text-white",
  rejected: "border-red-200 bg-red-50 text-[#DC2626]",
};

function PostPhotoArea({ post }: { post: CivicPost }) {
  const [slide, setSlide] = useState(0);
  const multiple = post.images.length > 1;

  if (!post.images.length) {
    return (
      <div className="flex aspect-[16/10] items-center justify-center rounded-2xl border border-slate-200/70 bg-gradient-to-br from-slate-100 via-white to-emerald-50/60">
        <span className="rounded-full border border-slate-200 bg-white/80 px-3 py-1 text-xs font-medium text-slate-500">
          {post.category} · No photo attached
        </span>
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-200/70 bg-slate-100">
      <div
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
        role="group"
        aria-roledescription="carousel"
        aria-label={`${post.title} photos`}
        onScroll={(event) => {
          const target = event.currentTarget;
          if (!target.clientWidth) return;
          const next = Math.round(target.scrollLeft / target.clientWidth);
          if (next !== slide) setSlide(next);
        }}
      >
        {post.images.map((image, index) => (
          <div
            key={`${post.id}-image-${index}`}
            role="img"
            aria-label={`${post.title} photo ${index + 1}`}
            className="relative aspect-[16/10] w-full shrink-0 snap-center bg-cover bg-center"
            style={{
              backgroundImage: `linear-gradient(180deg, rgba(15,23,42,0.04), rgba(15,23,42,0.28)), url("${image}")`,
              backgroundColor: index % 2 === 0 ? "#cbd5e1" : "#94a3b8",
            }}
          >
            <span className="absolute bottom-3 left-3 rounded-full border border-white/30 bg-slate-900/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md">
              {post.category}
            </span>
          </div>
        ))}
      </div>

      {multiple ? (
        <>
          <div className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-slate-900/50 px-2.5 py-1 backdrop-blur-md">
            {post.images.map((_, index) => (
              <span
                key={index}
                className={`h-1.5 rounded-full transition-all ${
                  index === slide ? "w-4 bg-white" : "w-1.5 bg-white/50"
                }`}
              />
            ))}
          </div>
          <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-slate-900/50 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-md">
            {slide + 1}/{post.images.length} · swipe
          </span>
        </>
      ) : null}
    </div>
  );
}

export function PostCard({ post, expanded = false }: { post: CivicPost; expanded?: boolean }) {
  const router = useRouter();
  const [status, setStatus] = useState<PostStatus>(post.status);
  const [upvoted, setUpvoted] = useState(post.viewerUpvoted);
  const [confirmed, setConfirmed] = useState(post.viewerConfirmed);
  const [upvoteCount, setUpvoteCount] = useState(post.upvotes);
  const [confirmCount, setConfirmCount] = useState(post.confirms);
  const [pinned, setPinned] = useState(post.verified);
  const [busy, setBusy] = useState<"upvote" | "confirm" | "resolve" | null>(null);
  const [actionError, setActionError] = useState("");

  const fixed = status === "resolved";
  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${post.location.lat},${post.location.lng}`;

  function openPost() {
    if (!expanded) router.push(`/post/${post.id}`);
  }

  async function handleUpvote() {
    if (busy) return;
    const previous = { active: upvoted, count: upvoteCount };
    const nextActive = !upvoted;
    setUpvoted(nextActive);
    setUpvoteCount(upvoteCount + (nextActive ? 1 : -1));
    setActionError("");
    setBusy("upvote");

    const result = await toggleUpvoteAction(post.id);
    setBusy(null);

    if (!result.ok) {
      setUpvoted(previous.active);
      setUpvoteCount(previous.count);
      setActionError(result.message);
      return;
    }
    if (typeof result.active === "boolean") setUpvoted(result.active);
    if (typeof result.count === "number") setUpvoteCount(result.count);
    router.refresh();
  }

  async function handleConfirm() {
    if (busy) return;
    const previous = { active: confirmed, count: confirmCount, verified: pinned, status };
    const nextActive = !confirmed;
    setConfirmed(nextActive);
    setConfirmCount(confirmCount + (nextActive ? 1 : -1));
    setActionError("");
    setBusy("confirm");

    const result = await toggleConfirmAction(post.id);
    setBusy(null);

    if (!result.ok) {
      setConfirmed(previous.active);
      setConfirmCount(previous.count);
      setPinned(previous.verified);
      setStatus(previous.status);
      setActionError(result.message);
      return;
    }
    if (typeof result.active === "boolean") setConfirmed(result.active);
    if (typeof result.count === "number") setConfirmCount(result.count);
    if (typeof result.verified === "boolean") setPinned(result.verified);
    if (result.status) setStatus(result.status as PostStatus);
    router.refresh();
  }

  async function handleResolve() {
    if (busy || fixed) return;
    setActionError("");
    setBusy("resolve");

    const result = await markResolvedAction(post.id);
    setBusy(null);

    if (!result.ok) {
      setActionError(result.message);
      return;
    }
    setStatus("resolved");
    setPinned(true);
    router.refresh();
  }

  return (
    <article
      onClick={openPost}
      onKeyDown={(event) => {
        if (expanded || event.target !== event.currentTarget) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openPost();
        }
      }}
      role={expanded ? undefined : "link"}
      tabIndex={expanded ? undefined : 0}
      aria-label={expanded ? undefined : `${post.title} — open report`}
      className={`rounded-3xl border border-slate-200/80 bg-white/75 p-4 shadow-sm shadow-slate-900/5 backdrop-blur-md transition-all focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20 sm:p-5 ${
        expanded ? "" : "cursor-pointer hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md hover:shadow-slate-900/5"
      }`}
    >
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${post.author.tint}`}
          >
            {post.author.initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{post.author.name}</p>
            <p className="truncate text-xs text-slate-500">
              @{post.author.username} · {post.timeAgo}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
          {post.urgent && !fixed ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-[#DC2626]">
              Urgent
            </span>
          ) : null}
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${STATUS_STYLES[status]}`}
          >
            {status === "verified" || status === "resolved" ? (
              <BadgeCheck className="h-3 w-3" />
            ) : status === "in_progress" ? (
              <Clock className="h-3 w-3" />
            ) : (
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
            )}
            {fixed ? "Resolved" : STATUS_LABELS[status]}
          </span>
        </div>
      </div>

      <div className="mt-3.5">
        <h2 className="text-base font-semibold leading-6 tracking-tight text-slate-900 sm:text-lg">
          {post.title}
        </h2>
        <p className="mt-1.5 text-sm leading-6 text-slate-600">{post.description}</p>
      </div>

      <div className="mt-4">
        <PostPhotoArea post={post} />
      </div>

      <div className="mt-3.5 flex flex-col gap-2 rounded-2xl border border-slate-200/70 bg-slate-50/75 px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2 text-xs text-slate-600">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#059669] shadow-sm">
            {pinned ? (
              <ShieldCheck className="h-3.5 w-3.5" />
            ) : (
              <span className="h-2 w-2 rounded-full bg-slate-400" />
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-800">{post.location.name}</p>
            <p className="truncate text-[11px] text-slate-500">
              {post.location.area || post.location.city}
              {typeof post.location.distanceKm === "number"
                ? ` · ${post.location.distanceKm.toFixed(1)} km away`
                : ""}
            </p>
          </div>
        </div>

        <a
          href={directionsUrl}
          target="_blank"
          rel="noreferrer"
          onClick={(event) => event.stopPropagation()}
          className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3 text-xs font-semibold text-[#059669] transition-colors hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
        >
          <Navigation className="h-3.5 w-3.5" />
          Get Directions
        </a>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            void handleUpvote();
          }}
          disabled={busy !== null}
          aria-pressed={upvoted}
          className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:opacity-70 ${
            upvoted
              ? "border-emerald-200 bg-emerald-50 text-[#059669]"
              : "border-slate-200 bg-white/80 text-slate-600 hover:bg-white hover:text-slate-900"
          }`}
        >
          <ThumbsUp className="h-3.5 w-3.5" />
          Upvote {upvoteCount}
        </button>

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            void handleConfirm();
          }}
          disabled={busy !== null}
          aria-pressed={confirmed}
          className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:opacity-70 ${
            confirmed
              ? "border-emerald-200 bg-emerald-50 text-[#059669]"
              : "border-slate-200 bg-white/80 text-slate-600 hover:bg-white hover:text-slate-900"
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Seen it {confirmCount}
        </button>

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            void handleResolve();
          }}
          disabled={fixed || busy !== null}
          className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40 disabled:opacity-70 ${
            fixed
              ? "cursor-default border-emerald-200 bg-emerald-50 text-[#059669]"
              : "border-slate-200 bg-white/80 text-slate-600 hover:border-emerald-200 hover:bg-emerald-50 hover:text-[#059669]"
          }`}
        >
          {fixed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Wrench className="h-3.5 w-3.5" />}
          {fixed ? "Fixed" : "Mark Fixed"}
        </button>

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            router.push(`/post/${post.id}#comments`);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-slate-200 bg-white/80 px-3.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-white hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/40"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          Comment {post.comments}
        </button>
      </div>

      {actionError ? (
        <p role="alert" className="mt-2 text-xs font-medium text-[#DC2626]">
          {actionError}
        </p>
      ) : null}
    </article>
  );
}
