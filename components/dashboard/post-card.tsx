"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  markResolvedAction,
  toggleConfirmAction,
  toggleUpvoteAction,
} from "@/app/actions/reports";
import {
  ArrowUpRight,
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

const EASE = [0.16, 1, 0.3, 1] as const;

/** Works even where the font variable is not provided by a parent (e.g. the post page). */
const DISPLAY = { fontFamily: "var(--font-fn-display), var(--font-fn-body), ui-sans-serif, system-ui, sans-serif" };

const STATUS_STYLES: Record<PostStatus, string> = {
  open: "border-black/[0.08] bg-[#E8E7E3] text-zinc-700",
  in_progress: "border-transparent bg-[#0C0C0D] text-white",
  verified: "border-emerald-900/10 bg-emerald-50 text-[#059669]",
  resolved: "border-transparent bg-[#059669] text-white",
  rejected: "border-red-900/10 bg-red-50 text-[#DC2626]",
};

/** Number that rolls up/down when it changes. */
function RollingNumber({ value }: { value: number }) {
  return (
    <span className="relative inline-flex h-[1.1em] overflow-hidden tabular-nums leading-none">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-100%", opacity: 0 }}
          transition={{ duration: 0.35, ease: EASE }}
          className="inline-block"
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function PostPhotoArea({ post }: { post: CivicPost }) {
  const [slide, setSlide] = useState(0);
  const multiple = post.images.length > 1;

  if (!post.images.length) {
    return (
      <div className="flex aspect-[16/10] items-center justify-center rounded-3xl border border-black/[0.06] bg-[#E8E7E3]">
        <span className="rounded-full bg-white/80 px-3.5 py-1.5 text-xs font-medium text-zinc-500">
          {post.category} · No photo attached
        </span>
      </div>
    );
  }

  return (
    <div className="group/photo relative overflow-hidden rounded-3xl bg-[#27272A]">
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
            className="relative aspect-[16/10] w-full shrink-0 snap-center overflow-hidden"
          >
            <div
              className="absolute inset-0 bg-cover bg-center grayscale-[0.25] contrast-[1.05] transition-transform duration-[1200ms] ease-out group-hover/photo:scale-[1.06]"
              style={{ backgroundImage: `url("${image}")` }}
            />
            {/* flat matte veil instead of a gradient */}
            <div aria-hidden className="absolute inset-0 bg-[#0C0C0D]/10" />
            <span className="absolute bottom-3 left-3 rounded-full bg-[#0C0C0D]/70 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
              {post.category}
            </span>
          </div>
        ))}
      </div>

      {multiple ? (
        <>
          <div className="pointer-events-none absolute bottom-3 right-3 flex items-center gap-1.5 rounded-full bg-[#0C0C0D]/70 px-2.5 py-1.5 backdrop-blur-md">
            {post.images.map((_, index) => (
              <motion.span
                key={index}
                animate={{ width: index === slide ? 16 : 6, opacity: index === slide ? 1 : 0.45 }}
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
                className="h-1.5 rounded-full bg-white"
              />
            ))}
          </div>
          <span
            className="pointer-events-none absolute right-3 top-3 rounded-full bg-[#0C0C0D]/70 px-2.5 py-1 text-[10px] font-semibold tabular-nums text-white backdrop-blur-md"
            style={DISPLAY}
          >
            {slide + 1}/{post.images.length}
          </span>
        </>
      ) : null}
    </div>
  );
}

/** Pill-shaped action button with a tap squish. */
function ActionButton({
  onClick,
  disabled,
  active = false,
  pressed,
  hoverAccent = false,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  pressed?: boolean;
  hoverAccent?: boolean;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      type="button"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      disabled={disabled}
      aria-pressed={pressed}
      whileTap={disabled ? undefined : { scale: 0.93 }}
      transition={{ type: "spring", stiffness: 500, damping: 24 }}
      className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/5 disabled:opacity-70 ${
        active
          ? "border-emerald-900/10 bg-emerald-50 text-[#059669]"
          : hoverAccent
            ? "border-black/[0.08] bg-white text-zinc-600 hover:border-emerald-900/15 hover:bg-emerald-50 hover:text-[#059669]"
            : "border-black/[0.08] bg-white text-zinc-600 hover:border-black/25 hover:text-[#0C0C0D]"
      }`}
    >
      {children}
    </motion.button>
  );
}

export function PostCard({ post, expanded = false }: { post: CivicPost; expanded?: boolean }) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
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
      className={`group/card relative rounded-[2rem] border border-black/[0.07] bg-white/85 p-4 backdrop-blur-sm transition-colors duration-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/10 sm:p-5 ${
        expanded ? "" : "cursor-pointer hover:border-black/20"
      }`}
    >
      {/* header */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ring-2 ring-white ${post.author.tint}`}
            style={DISPLAY}
          >
            {post.author.initials}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#0C0C0D]">{post.author.name}</p>
            <p className="truncate text-xs text-zinc-500">
              @{post.author.username} · {post.timeAgo}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">
          {post.urgent && !fixed ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-900/10 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-[#DC2626]">
              <span className="relative flex h-1.5 w-1.5">
                {!reduceMotion && (
                  <motion.span
                    aria-hidden
                    className="absolute inset-0 rounded-full bg-[#DC2626]"
                    animate={{ scale: [1, 2.6], opacity: [0.55, 0] }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
                  />
                )}
                <span className="relative h-1.5 w-1.5 rounded-full bg-[#DC2626]" />
              </span>
              Urgent
            </span>
          ) : null}

          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={status}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ duration: 0.25, ease: EASE }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${STATUS_STYLES[status]}`}
            >
              {status === "verified" || status === "resolved" ? (
                <BadgeCheck className="h-3 w-3" />
              ) : status === "in_progress" ? (
                <Clock className="h-3 w-3" />
              ) : (
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
              )}
              {fixed ? "Resolved" : STATUS_LABELS[status]}
            </motion.span>
          </AnimatePresence>
        </div>
      </div>

      {/* title + description */}
      <div className="mt-4 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            className="text-lg font-semibold leading-[1.2] tracking-[-0.03em] text-[#0C0C0D] sm:text-xl"
            style={DISPLAY}
          >
            {post.title}
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-zinc-600">{post.description}</p>
        </div>
        {!expanded && (
          <span
            aria-hidden
            className="mt-0.5 hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-black/[0.08] bg-[#F4F3F0] text-[#0C0C0D] transition-all duration-500 group-hover/card:rotate-45 group-hover/card:border-transparent group-hover/card:bg-[#0C0C0D] group-hover/card:text-white sm:inline-flex"
          >
            <ArrowUpRight className="h-4 w-4 -rotate-45" />
          </span>
        )}
      </div>

      {/* photos */}
      <div className="mt-4">
        <PostPhotoArea post={post} />
      </div>

      {/* location strip */}
      <div className="mt-3.5 flex flex-col gap-2.5 rounded-3xl bg-[#F4F3F0] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3 text-xs text-zinc-600">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#059669]">
            <AnimatePresence mode="wait" initial={false}>
              {pinned ? (
                <motion.span
                  key="pinned"
                  initial={{ scale: 0, rotate: -40 }}
                  animate={{ scale: 1, rotate: 0 }}
                  exit={{ scale: 0 }}
                  transition={{ type: "spring", stiffness: 420, damping: 18 }}
                  className="inline-flex"
                >
                  <ShieldCheck className="h-4 w-4" />
                </motion.span>
              ) : (
                <motion.span
                  key="unpinned"
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  exit={{ scale: 0 }}
                  className="h-2 w-2 rounded-full bg-zinc-400"
                />
              )}
            </AnimatePresence>
          </span>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-[#0C0C0D]">{post.location.name}</p>
            <p className="truncate text-[11px] text-zinc-500">
              {post.location.area || post.location.city}
              {typeof post.location.distanceKm === "number"
                ? ` · ${post.location.distanceKm.toFixed(1)} km away`
                : ""}
            </p>
          </div>
        </div>

        <motion.a
          href={directionsUrl}
          target="_blank"
          rel="noreferrer"
          onClick={(event) => event.stopPropagation()}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.95 }}
          className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#0C0C0D] px-4 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/20"
        >
          <Navigation className="h-3.5 w-3.5" />
          Get Directions
        </motion.a>
      </div>

      {/* actions */}
      <div className="mt-3.5 flex flex-wrap items-center gap-2">
        <ActionButton onClick={() => void handleUpvote()} disabled={busy !== null} active={upvoted} pressed={upvoted}>
          <motion.span
            key={String(upvoted)}
            initial={upvoted ? { scale: 0.5, rotate: -25 } : false}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 14 }}
            className="inline-flex"
          >
            <ThumbsUp className={`h-3.5 w-3.5 ${upvoted ? "fill-current" : ""}`} />
          </motion.span>
          Upvote <RollingNumber value={upvoteCount} />
        </ActionButton>

        <ActionButton onClick={() => void handleConfirm()} disabled={busy !== null} active={confirmed} pressed={confirmed}>
          <ShieldCheck className="h-3.5 w-3.5" />
          Seen it <RollingNumber value={confirmCount} />
        </ActionButton>

        <ActionButton
          onClick={() => void handleResolve()}
          disabled={fixed || busy !== null}
          active={fixed}
          hoverAccent
        >
          {fixed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Wrench className="h-3.5 w-3.5" />}
          {fixed ? "Fixed" : "Mark Fixed"}
        </ActionButton>

        <ActionButton onClick={() => router.push(`/post/${post.id}#comments`)}>
          <MessageCircle className="h-3.5 w-3.5" />
          Comment {post.comments}
        </ActionButton>
      </div>

      <AnimatePresence>
        {actionError ? (
          <motion.p
            role="alert"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden pt-2 text-xs font-medium text-[#DC2626]"
          >
            {actionError}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </article>
  );
}