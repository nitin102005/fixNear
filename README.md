This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Auth setup

Auth uses Supabase with server-side sessions (`proxy.ts` refreshes cookies; pages and server actions re-check the user).

1. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env`.
2. Run these files in order in the Supabase SQL editor:
   - `supabase/migrations/20251219120000_profiles_and_rls.sql`
   - `supabase/migrations/20251220120000_reports_and_civic_actions.sql` (reports, images, upvotes, "seen it" confirmations, comments, activity events, RPCs, RLS, and the `report-images` storage bucket)
   - `supabase/migrations/20261220130000_report_notifications.sql` (upvote activity events and per-user notification read receipts)
   - `supabase/migrations/002_system_upgrades.sql` (critical escalation/AI score columns, AI evaluation queue, admin analytics RPC)
   - `supabase/migrations/20261221120000_ai_realness_and_fixed_votes.sql` (AI realness evaluation fields, unique "Mark as Fixed" votes, server-side verified/fixed thresholds and RLS)
   - `supabase/migrations/20261221130000_delete_own_reports.sql` (lets users delete their own reports)

   Re-run them after pulling changes to pick up trigger/policy updates.
   AI review runs via `POST /api/workers/ai-eval` with `Authorization: Bearer <CRON_SECRET>` (and is also kicked off asynchronously when a report is created). It uses the server-only `GEMINI_API_KEY` and defaults to `gemini-3.5-flash-lite` (override with `GEMINI_MODEL` if needed).
3. Add these Redirect URLs in Supabase Authentication → URL configuration (and the production equivalents):
   - `http://localhost:3000/auth/callback`
   - `http://localhost:3000/auth/confirm`
4. After you sign up, promote the first admin in the SQL editor: `update public.profiles set role = 'admin' where email = 'you@example.com';`
5. Auth flow: sign in uses Google OAuth only and lands on `/dashboard` (`/admin` for admins). Sign up uses Google OAuth, then Supabase emails a one-time OTP (`signInWithOtp` on the existing Google user) that must be verified at `/signup/verify`; the temporary Google session is cleared locally before the OTP screen so it cannot bypass verification. The app accepts 6–10 digit OTPs to match Supabase's OTP length setting (Authentication → Providers → Email → OTP Length; default 6).
6. In Supabase Authentication → Email Templates, set the **Magic Link** template (not just Confirm signup) to the OTP template so `{{ .Token }}` is emailed:
   ```html
   <h2>One-Time Passcode</h2>
   <p>Enter this code to sign in: <strong>{{ .Token }}</strong></p>
   ```
   The **Confirm signup** template can use the same OTP HTML for consistency.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
