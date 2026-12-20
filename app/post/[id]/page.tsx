import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, MessageCircle, ShieldCheck } from "lucide-react";
import { SubpageShell } from "@/components/app/subpage-shell";
import { PostCard } from "@/components/dashboard/post-card";
import { requireAccount } from "@/lib/auth/session";
import { getPostById } from "@/lib/data/posts";

const SAMPLE_COMMENTS = [
  {
    name: "Priya Nair",
    username: "priya.nair",
    initials: "PN",
    tint: "bg-emerald-700",
    time: "35m ago",
    body: "Confirmed this morning — the pothole is still there and gets worse after rain.",
  },
  {
    name: "Rohan Iyer",
    username: "rohan.iyer",
    initials: "RI",
    tint: "bg-sky-800",
    time: "1h ago",
    body: "Reported to the ward helpline as well. Hoping for a quick patch-up.",
  },
];

async function PostDetailScreen({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const account = await requireAccount(`/post/${id}`);
  const post = getPostById(id);

  if (!post) notFound();

  return (
    <SubpageShell
      account={account}
      title="Report details"
      description={`Posted by @${post.author.username} · ${post.createdAt}`}
    >
      <div className="flex flex-col gap-5">
        <PostCard post={post} expanded />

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
          <ol className="mt-4 space-y-4">
            <li className="flex gap-3">
              <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1E293B] text-white">
                <CheckCircle2 className="h-3.5 w-3.5" />
              </span>
              <div>
                <p className="text-sm font-medium text-slate-800">Report submitted</p>
                <p className="text-xs leading-5 text-slate-500">
                  {post.createdAt} · {post.location.area}
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                <ShieldCheck className="h-3.5 w-3.5" />
              </span>
              <div>
                <p className="text-sm font-medium text-slate-800">
                  {post.verified ? "Verified by neighbours" : "Awaiting community confirmation"}
                </p>
                <p className="text-xs leading-5 text-slate-500">
                  {post.confirms} confirmations · {post.upvotes} upvotes
                </p>
              </div>
            </li>
          </ol>
        </section>

        <section
          id="comments"
          className="rounded-3xl border border-slate-200/80 bg-white/75 p-5 shadow-sm shadow-slate-900/5 backdrop-blur-md"
        >
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-slate-500" />
            <h2 className="text-base font-semibold tracking-tight text-slate-900">
              Comments ({post.comments})
            </h2>
          </div>

          <div className="mt-4 flex flex-col gap-3">
            {SAMPLE_COMMENTS.map((comment) => (
              <div
                key={comment.username}
                className="rounded-2xl border border-slate-200/70 bg-slate-50/70 p-3.5"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold text-white ${comment.tint}`}
                  >
                    {comment.initials}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-slate-800">{comment.name}</p>
                    <p className="text-[11px] text-slate-500">
                      @{comment.username} · {comment.time}
                    </p>
                  </div>
                </div>
                <p className="mt-2.5 text-sm leading-6 text-slate-600">{comment.body}</p>
              </div>
            ))}
          </div>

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
