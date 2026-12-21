"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  Clock,
  LoaderCircle,
  MessageCircle,
  Navigation,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import {
  STATUS_LABELS,
  type AiEvalStatus,
  type CivicPost,
  type PostStatus,
} from "@/lib/data/posts";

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

const AI_STATUS_LABELS: Record<AiEvalStatus, string> = {
  none: "AI review not started",
  pending: "AI review queued",
  processing: "AI review in progress",
  done: "AI review complete",
  failed: "AI review unavailable",
};

const AI_STATUS_STYLES: Record<AiEvalStatus, string> = {
  none: "border-black/[0.06] bg-white text-zinc-600",
  pending: "border-amber-900/10 bg-amber-50 text-amber-800",
  processing: "border-sky-900/10 bg-sky-50 text-sky-700",
  done: "border-emerald-900/10 bg-emerald-50 text-[#059669]",
  failed: "border-rose-900/10 bg-rose-50 text-rose-700",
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

const INTERACTION_DEBOUNCE_MS = 500;
const AI_POLL_INTERVAL_MS = 4000;
const AI_POLL_MAX_ATTEMPTS = 30;

type TrustState = {
  upvoted: boolean;
  upvoteCount: number;
  confirmed: boolean;
  confirmCount: number;
  fixedVote: boolean;
  fixedVoteCount: number;
  status: PostStatus;
  verified: boolean;
  isFixed: boolean;
  isCritical: boolean;
  criticalityScore: number;
  realnessScore: number;
  aiRealnessScore: number;
  aiEvalStatus: AiEvalStatus;
  aiEvalReason: string;
};

type StatusApiResponse = {
  ok?: boolean;
  realnessScore?: number;
  aiRealnessScore?: number;
  aiEvalStatus?: AiEvalStatus;
  aiEvalReason?: string;
  verified?: boolean;
  status?: PostStatus;
  fixedVotes?: number;
  isFixed?: boolean;
  isCritical?: boolean;
  criticalityScore?: number;
};

function isCommunityVerified(upvotes: number, confirms: number) {
  return upvotes > 10 && confirms > 10;
}

export function PostCard({
  post,
  expanded = false,
  onDeleted,
}: {
  post: CivicPost;
  expanded?: boolean;
  onDeleted?: (id: string) => void;
}) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();

  const initialTrust: TrustState = {
    upvoted: post.viewerUpvoted,
    upvoteCount: post.upvotes,
    confirmed: post.viewerConfirmed,
    confirmCount: post.confirms,
    fixedVote: post.viewerFixed,
    fixedVoteCount: post.fixedVotes,
    status: post.status,
    verified: post.verified,
    isFixed: post.isFixed,
    isCritical: post.isCritical,
    criticalityScore: post.criticalityScore,
    realnessScore: post.realnessScore,
    aiRealnessScore: post.aiRealnessScore,
    aiEvalStatus: post.aiEvalStatus,
    aiEvalReason: post.aiEvalReason,
  };

  const [status, setStatus] = useState<PostStatus>(initialTrust.status);
  const [upvoted, setUpvoted] = useState(initialTrust.upvoted);
  const [confirmed, setConfirmed] = useState(initialTrust.confirmed);
  const [fixedVote, setFixedVote] = useState(initialTrust.fixedVote);
  const [upvoteCount, setUpvoteCount] = useState(initialTrust.upvoteCount);
  const [confirmCount, setConfirmCount] = useState(initialTrust.confirmCount);
  const [fixedVoteCount, setFixedVoteCount] = useState(initialTrust.fixedVoteCount);
  const [verified, setVerified] = useState(initialTrust.verified);
  const [isFixed, setIsFixed] = useState(initialTrust.isFixed);
  const [isCritical, setIsCritical] = useState(initialTrust.isCritical);
  const [criticalityScore, setCriticalityScore] = useState(initialTrust.criticalityScore);
  const [realnessScore, setRealnessScore] = useState(initialTrust.realnessScore);
  const [aiRealnessScore, setAiRealnessScore] = useState(initialTrust.aiRealnessScore);
  const [aiEvalStatus, setAiEvalStatus] = useState<AiEvalStatus>(initialTrust.aiEvalStatus);
  const [aiEvalReason, setAiEvalReason] = useState(initialTrust.aiEvalReason);
  const [actionError, setActionError] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const serverRef = useRef<TrustState>(initialTrust);
  const upvoteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const confirmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fixedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const applyTrust = useCallback((next: TrustState) => {
    serverRef.current = next;
    setStatus(next.status);
    setUpvoted(next.upvoted);
    setConfirmed(next.confirmed);
    setFixedVote(next.fixedVote);
    setUpvoteCount(next.upvoteCount);
    setConfirmCount(next.confirmCount);
    setFixedVoteCount(next.fixedVoteCount);
    setVerified(next.verified);
    setIsFixed(next.isFixed);
    setIsCritical(next.isCritical);
    setCriticalityScore(next.criticalityScore);
    setRealnessScore(next.realnessScore);
    setAiRealnessScore(next.aiRealnessScore);
    setAiEvalStatus(next.aiEvalStatus);
    setAiEvalReason(next.aiEvalReason);
  }, []);

  useEffect(() => {
    return () => {
      if (upvoteTimerRef.current) clearTimeout(upvoteTimerRef.current);
      if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current);
      if (fixedTimerRef.current) clearTimeout(fixedTimerRef.current);
    };
  }, []);

  // Refresh AI evaluation results while a report is queued or being reviewed.
  const aiPending = aiEvalStatus === "pending" || aiEvalStatus === "processing";
  useEffect(() => {
    if (!aiPending) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;

    const poll = async () => {
      attempts += 1;
      try {
        const response = await fetch(`/api/reports/${post.id}/status`, {
          cache: "no-store",
        });
        if (response.ok) {
          const result = (await response.json()) as StatusApiResponse;
          if (!cancelled && result.ok) {
            const current = serverRef.current;
            const nextEvalStatus = result.aiEvalStatus ?? current.aiEvalStatus;
            const nextVerified = typeof result.verified === "boolean" ? result.verified : current.verified;
            const nextAiScore =
              typeof result.aiRealnessScore === "number"
                ? result.aiRealnessScore
                : current.aiRealnessScore;
            applyTrust({
              ...current,
              aiEvalStatus: nextEvalStatus,
              aiEvalReason: result.aiEvalReason ?? current.aiEvalReason,
              aiRealnessScore: nextAiScore,
              verified: nextVerified,
              realnessScore:
                typeof result.realnessScore === "number"
                  ? result.realnessScore
                  : nextVerified
                    ? 100
                    : nextAiScore,
              status: result.status ?? current.status,
              isFixed: typeof result.isFixed === "boolean" ? result.isFixed : current.isFixed,
              isCritical:
                typeof result.isCritical === "boolean" ? result.isCritical : current.isCritical,
              criticalityScore:
                typeof result.criticalityScore === "number"
                  ? result.criticalityScore
                  : current.criticalityScore,
            });
          }
        }
      } catch {
        // Background polling should fail quietly; the card remains usable.
      }

      if (
        !cancelled &&
        attempts < AI_POLL_MAX_ATTEMPTS &&
        (serverRef.current.aiEvalStatus === "pending" ||
          serverRef.current.aiEvalStatus === "processing")
      ) {
        timer = setTimeout(poll, AI_POLL_INTERVAL_MS);
      }
    };

    timer = setTimeout(poll, 1500);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [post.id, aiPending, applyTrust]);

  // Close the delete confirmation with Escape.
  useEffect(() => {
    if (!confirmingDelete) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !deleting) setConfirmingDelete(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [confirmingDelete, deleting]);

  const fixed = isFixed;
  const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${post.location.lat},${post.location.lng}`;

  function openPost() {
    if (!expanded) router.push(`/post/${post.id}`);
  }

  async function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    setDeleteError("");

    try {
      const response = await fetch(`/api/reports/${post.id}`, { method: "DELETE" });
      let result: { ok?: boolean; message?: string } = {};
      try {
        result = (await response.json()) as { ok?: boolean; message?: string };
      } catch {
        // Non-JSON error response; fall back to the generic message below.
      }

      if (!response.ok || !result.ok) {
        setDeleteError(result.message || "Your report could not be deleted. Try again.");
        setDeleting(false);
        return;
      }

      setDeleting(false);
      setConfirmingDelete(false);
      onDeleted?.(post.id);
      if (expanded) {
        router.push("/dashboard");
      }
      router.refresh();
    } catch {
      setDeleting(false);
      setDeleteError("Network error. Your report was not deleted.");
    }
  }

  function handleUpvote() {
    const nextActive = !upvoted;
    const baseCount =
      serverRef.current.upvoteCount +
      (nextActive === serverRef.current.upvoted ? 0 : nextActive ? 1 : -1);
    const optimisticCount = Math.max(0, baseCount);
    const optimisticVerified = isCommunityVerified(optimisticCount, confirmCount);

    setUpvoted(nextActive);
    setUpvoteCount(optimisticCount);
    setVerified(optimisticVerified);
    setRealnessScore(optimisticVerified ? 100 : aiRealnessScore);
    setActionError("");

    if (upvoteTimerRef.current) clearTimeout(upvoteTimerRef.current);
    upvoteTimerRef.current = setTimeout(async () => {
      if (nextActive === serverRef.current.upvoted) {
        return;
      }

      try {
        const response = await fetch("/api/interactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reportId: post.id,
            action: "upvote",
            desiredActive: nextActive,
          }),
        });
        const result = (await response.json()) as {
          ok?: boolean;
          active?: boolean;
          count?: number;
          isCritical?: boolean;
          verified?: boolean;
          status?: PostStatus;
          realnessScore?: number;
          aiRealnessScore?: number;
          aiEvalStatus?: AiEvalStatus;
          aiEvalReason?: string;
          fixedVotes?: number;
          isFixed?: boolean;
          message?: string;
        };

        if (!response.ok || !result.ok) {
          applyTrust(serverRef.current);
          setActionError(result.message || "Your upvote could not be saved.");
          return;
        }

        const current = serverRef.current;
        const committedActive = typeof result.active === "boolean" ? result.active : nextActive;
        const committedCount = typeof result.count === "number" ? result.count : optimisticCount;
        const committedAiScore =
          typeof result.aiRealnessScore === "number"
            ? result.aiRealnessScore
            : current.aiRealnessScore;
        const committedVerified =
          typeof result.verified === "boolean"
            ? result.verified
            : isCommunityVerified(committedCount, current.confirmCount);

        applyTrust({
          ...current,
          upvoted: committedActive,
          upvoteCount: committedCount,
          isCritical:
            typeof result.isCritical === "boolean"
              ? result.isCritical
              : committedCount > 10 || current.isCritical,
          verified: committedVerified,
          aiRealnessScore: committedAiScore,
          realnessScore:
            typeof result.realnessScore === "number"
              ? result.realnessScore
              : committedVerified
                ? 100
                : committedAiScore,
          status: result.status ?? current.status,
          fixedVoteCount:
            typeof result.fixedVotes === "number" ? result.fixedVotes : current.fixedVoteCount,
          isFixed: typeof result.isFixed === "boolean" ? result.isFixed : current.isFixed,
          aiEvalStatus: result.aiEvalStatus ?? current.aiEvalStatus,
          aiEvalReason: result.aiEvalReason ?? current.aiEvalReason,
        });
      } catch {
        applyTrust(serverRef.current);
        setActionError("Network error. Your upvote was rolled back.");
      }
    }, INTERACTION_DEBOUNCE_MS);
  }

  function handleConfirm() {
    const nextActive = !confirmed;
    const baseCount =
      serverRef.current.confirmCount +
      (nextActive === serverRef.current.confirmed ? 0 : nextActive ? 1 : -1);
    const optimisticCount = Math.max(0, baseCount);
    const optimisticVerified = isCommunityVerified(upvoteCount, optimisticCount);

    setConfirmed(nextActive);
    setConfirmCount(optimisticCount);
    setVerified(optimisticVerified);
    setRealnessScore(optimisticVerified ? 100 : aiRealnessScore);
    setActionError("");

    if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current);
    confirmTimerRef.current = setTimeout(async () => {
      if (nextActive === serverRef.current.confirmed) {
        return;
      }

      try {
        const response = await fetch("/api/interactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reportId: post.id,
            action: "confirm",
            desiredActive: nextActive,
          }),
        });
        const result = (await response.json()) as {
          ok?: boolean;
          active?: boolean;
          count?: number;
          verified?: boolean;
          status?: PostStatus;
          realnessScore?: number;
          aiRealnessScore?: number;
          aiEvalStatus?: AiEvalStatus;
          aiEvalReason?: string;
          fixedVotes?: number;
          isFixed?: boolean;
          message?: string;
        };

        if (!response.ok || !result.ok) {
          applyTrust(serverRef.current);
          setActionError(result.message || "Your confirmation could not be saved.");
          return;
        }

        const current = serverRef.current;
        const committedActive = typeof result.active === "boolean" ? result.active : nextActive;
        const committedCount = typeof result.count === "number" ? result.count : optimisticCount;
        const committedAiScore =
          typeof result.aiRealnessScore === "number"
            ? result.aiRealnessScore
            : current.aiRealnessScore;
        const committedVerified =
          typeof result.verified === "boolean"
            ? result.verified
            : isCommunityVerified(current.upvoteCount, committedCount);

        applyTrust({
          ...current,
          confirmed: committedActive,
          confirmCount: committedCount,
          verified: committedVerified,
          aiRealnessScore: committedAiScore,
          realnessScore:
            typeof result.realnessScore === "number"
              ? result.realnessScore
              : committedVerified
                ? 100
                : committedAiScore,
          status: result.status ?? current.status,
          fixedVoteCount:
            typeof result.fixedVotes === "number" ? result.fixedVotes : current.fixedVoteCount,
          isFixed: typeof result.isFixed === "boolean" ? result.isFixed : current.isFixed,
          aiEvalStatus: result.aiEvalStatus ?? current.aiEvalStatus,
          aiEvalReason: result.aiEvalReason ?? current.aiEvalReason,
        });
      } catch {
        applyTrust(serverRef.current);
        setActionError("Network error. Your confirmation was rolled back.");
      }
    }, INTERACTION_DEBOUNCE_MS);
  }

  function handleFixedVote() {
    if (serverRef.current.isFixed) return;
    const nextActive = !fixedVote;
    const baseCount =
      serverRef.current.fixedVoteCount +
      (nextActive === serverRef.current.fixedVote ? 0 : nextActive ? 1 : -1);
    const optimisticCount = Math.max(0, baseCount);
    const optimisticFixed = optimisticCount >= 10;

    setFixedVote(nextActive);
    setFixedVoteCount(optimisticCount);
    if (optimisticFixed) {
      setIsFixed(true);
      setStatus("resolved");
    }
    setActionError("");

    if (fixedTimerRef.current) clearTimeout(fixedTimerRef.current);
    fixedTimerRef.current = setTimeout(async () => {
      if (nextActive === serverRef.current.fixedVote) {
        return;
      }

      try {
        const response = await fetch("/api/interactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reportId: post.id,
            action: "fixed",
            desiredActive: nextActive,
          }),
        });
        const result = (await response.json()) as {
          ok?: boolean;
          active?: boolean;
          count?: number;
          fixedVotes?: number;
          isFixed?: boolean;
          status?: PostStatus;
          verified?: boolean;
          realnessScore?: number;
          aiRealnessScore?: number;
          aiEvalStatus?: AiEvalStatus;
          aiEvalReason?: string;
          message?: string;
        };

        if (!response.ok || !result.ok) {
          applyTrust(serverRef.current);
          setActionError(result.message || "Your fixed vote could not be saved.");
          return;
        }

        const current = serverRef.current;
        const committedActive = typeof result.active === "boolean" ? result.active : nextActive;
        const committedCount =
          typeof result.count === "number"
            ? result.count
            : typeof result.fixedVotes === "number"
              ? result.fixedVotes
              : optimisticCount;

        applyTrust({
          ...current,
          fixedVote: committedActive,
          fixedVoteCount: committedCount,
          isFixed: typeof result.isFixed === "boolean" ? result.isFixed : committedCount >= 10,
          status: result.status ?? (committedCount >= 10 ? "resolved" : current.status),
          verified: typeof result.verified === "boolean" ? result.verified : current.verified,
          realnessScore:
            typeof result.realnessScore === "number" ? result.realnessScore : current.realnessScore,
          aiRealnessScore:
            typeof result.aiRealnessScore === "number"
              ? result.aiRealnessScore
              : current.aiRealnessScore,
          aiEvalStatus: result.aiEvalStatus ?? current.aiEvalStatus,
          aiEvalReason: result.aiEvalReason ?? current.aiEvalReason,
        });
      } catch {
        applyTrust(serverRef.current);
        setActionError("Network error. Your fixed vote was rolled back.");
      }
    }, INTERACTION_DEBOUNCE_MS);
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
          {isCritical && !fixed ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-900/15 bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white">
              Critical{criticalityScore > 0 ? ` · ${criticalityScore}` : ""}
            </span>
          ) : null}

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
            {verified ? (
              <motion.span
                key="verified-badge"
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={{ duration: 0.25, ease: EASE }}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-900/10 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-[#059669]"
              >
                <BadgeCheck className="h-3 w-3" />
                Verified
              </motion.span>
            ) : null}
          </AnimatePresence>

          <AnimatePresence mode="wait" initial={false}>
            {isFixed ? (
              <motion.span
                key="fixed-badge"
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={{ duration: 0.25, ease: EASE }}
                className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-[#0C0C0D] px-2.5 py-1 text-[11px] font-semibold text-white"
              >
                <CheckCircle2 className="h-3 w-3" />
                Fixed
              </motion.span>
            ) : null}
          </AnimatePresence>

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
              {status === "resolved" ? "Resolved" : STATUS_LABELS[status]}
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

      {/* realness + AI review */}
      <div className="mt-3.5 flex flex-wrap items-center gap-2 rounded-2xl border border-black/[0.06] bg-[#F8F7F5] px-3 py-2.5">
        <span
          className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-[#0C0C0D] px-2.5 py-1 text-[11px] font-semibold tabular-nums text-white"
          title="Server-calculated realness score. AI review helps flag mismatches; it is not an authenticity guarantee."
        >
          Realness {realnessScore}%
        </span>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${AI_STATUS_STYLES[aiEvalStatus]}`}
        >
          <Sparkles className="h-3 w-3" />
          {AI_STATUS_LABELS[aiEvalStatus]}
          {aiEvalStatus === "done" && aiRealnessScore > 0
            ? ` · ${aiRealnessScore}% visual match`
            : ""}
        </span>

        {verified ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-900/10 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-[#059669]">
            <ShieldCheck className="h-3 w-3" />
            100% community verified
          </span>
        ) : null}

        {isFixed ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0C0C0D]">
            <CheckCircle2 className="h-3 w-3 text-[#059669]" />
            Fixed by community
          </span>
        ) : null}

        {aiEvalReason ? (
          <p
            className={`w-full text-[11px] leading-5 text-zinc-600 ${
              expanded ? "" : "line-clamp-2"
            }`}
            title={aiEvalReason}
          >
            <span className="font-semibold text-zinc-700">AI note:</span> {aiEvalReason}
          </p>
        ) : null}

        {expanded ? (
          <p className="w-full text-[11px] leading-5 text-zinc-500">
            AI visual review helps flag mismatches and photos of screens, but it cannot guarantee
            that a photo is authentic. Neighbours verify reports with more than 10 unique upvotes
            and more than 10 unique &ldquo;Seen it&rdquo; confirmations.
          </p>
        ) : null}
      </div>

      {/* location strip */}
      <div className="mt-3.5 flex flex-col gap-2.5 rounded-3xl bg-[#F4F3F0] px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3 text-xs text-zinc-600">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#059669]">
            <AnimatePresence mode="wait" initial={false}>
              {verified ? (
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
        <ActionButton onClick={handleUpvote} active={upvoted} pressed={upvoted}>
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

        <ActionButton onClick={handleConfirm} active={confirmed} pressed={confirmed}>
          <ShieldCheck className="h-3.5 w-3.5" />
          Seen it <RollingNumber value={confirmCount} />
        </ActionButton>

        <ActionButton
          onClick={handleFixedVote}
          disabled={fixed}
          active={fixedVote || fixed}
          pressed={fixedVote || fixed}
          hoverAccent
        >
          {fixed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Wrench className="h-3.5 w-3.5" />}
          {fixed ? "Fixed" : "Mark Fixed"}{" "}
          <RollingNumber value={fixedVoteCount} />
        </ActionButton>

        <ActionButton onClick={() => router.push(`/post/${post.id}#comments`)}>
          <MessageCircle className="h-3.5 w-3.5" />
          Comment {post.comments}
        </ActionButton>

        {post.isOwner ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setDeleteError("");
              setConfirmingDelete(true);
            }}
            aria-label={`Delete report: ${post.title}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-red-900/10 bg-white px-3.5 text-xs font-semibold text-[#DC2626] transition-colors hover:border-red-900/20 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-900/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </button>
        ) : null}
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

      {confirmingDelete && typeof document !== "undefined"
        ? createPortal(
            <motion.div
              key="delete-report-modal"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="fixed inset-0 z-50 flex items-end justify-center bg-[#0C0C0D]/55 px-4 pb-4 backdrop-blur-sm sm:items-center sm:pb-0"
              onClick={(event) => {
                event.stopPropagation();
                if (event.target === event.currentTarget && !deleting) {
                  setConfirmingDelete(false);
                }
              }}
            >
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby={`delete-report-title-${post.id}`}
                aria-describedby={`delete-report-description-${post.id}`}
                initial={{ y: 32, scale: 0.97, opacity: 0 }}
                animate={{ y: 0, scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 26 }}
                onClick={(event) => event.stopPropagation()}
                className="w-full max-w-md rounded-[2rem] border border-black/[0.07] bg-[#F4F3F0] p-6 text-left shadow-2xl shadow-black/20"
                style={DISPLAY}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-[#DC2626]">
                    <Trash2 className="h-5 w-5" />
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!deleting) setConfirmingDelete(false);
                    }}
                    aria-label="Close delete confirmation"
                    disabled={deleting}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/80 text-zinc-500 transition-colors hover:bg-white hover:text-[#0C0C0D] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/10 disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <h2
                  id={`delete-report-title-${post.id}`}
                  className="mt-4 text-2xl font-semibold leading-tight tracking-[-0.03em] text-[#0C0C0D]"
                >
                  Delete this report?
                </h2>
                <p
                  id={`delete-report-description-${post.id}`}
                  className="mt-2 text-sm leading-6 text-zinc-600"
                >
                  This permanently removes{" "}
                  <span className="font-semibold text-[#0C0C0D]">{post.title}</span>, including
                  its photos, comments, votes and AI review. This action cannot be undone.
                </p>

                {deleteError ? (
                  <p
                    role="alert"
                    className="mt-4 rounded-2xl border border-red-900/10 bg-red-50 px-3.5 py-2.5 text-xs font-medium leading-5 text-[#DC2626]"
                  >
                    {deleteError}
                  </p>
                ) : null}

                <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    autoFocus
                    onClick={() => setConfirmingDelete(false)}
                    disabled={deleting}
                    className="inline-flex h-11 items-center justify-center rounded-full border border-black/[0.08] bg-white px-5 text-sm font-semibold text-zinc-700 transition-colors hover:border-black/20 hover:text-[#0C0C0D] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-black/10 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete()}
                    disabled={deleting}
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#DC2626] px-5 text-sm font-semibold text-white transition-colors hover:bg-red-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-900/20 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {deleting ? (
                      <>
                        <LoaderCircle className="h-4 w-4 animate-spin" />
                        Deleting…
                      </>
                    ) : (
                      <>
                        <Trash2 className="h-4 w-4" />
                        Delete report
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            </motion.div>,
            document.body,
          )
        : null}
    </article>
  );
}
