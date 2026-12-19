import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-6 py-20">
      <p className="text-sm font-medium text-zinc-500">Local issues, tracked in public</p>
      <h1 className="max-w-xl text-4xl font-semibold tracking-tight">
        Report a problem near you and follow it until it is fixed.
      </h1>
      <p className="max-w-xl text-lg leading-8 text-zinc-600 dark:text-zinc-400">
        Sign in to keep a profile, file reports, and see how they move. Admins moderate from a
        separate area that the database, not just the page, protects.
      </p>
      <div className="flex gap-3 text-sm">
        <Link
          href="/signup"
          className="inline-flex h-10 items-center rounded-lg bg-zinc-900 px-4 font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          Create an account
        </Link>
        <Link href="/login" className="inline-flex h-10 items-center rounded-lg px-4 font-medium">
          Sign in
        </Link>
      </div>
    </main>
  );
}
