-- FixNear: let signed-in users delete their own reports.
-- Run after 20261221120000_ai_realness_and_fixed_votes.sql (safe to re-run).
--
-- Related rows (photos, votes, confirmations, comments, events, AI queue and
-- evaluations) are removed by existing ON DELETE CASCADE foreign keys.
-- Storage cleanup for report photos is handled by the delete API route.

drop policy if exists "reports_delete_own_open_or_admin" on public.reports;
drop policy if exists "reports_delete_own_or_admin" on public.reports;

create policy "reports_delete_own_or_admin"
on public.reports for delete to authenticated
using (public.is_admin() or author_id = auth.uid());
