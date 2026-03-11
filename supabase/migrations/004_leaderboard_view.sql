-- ============================================================
-- 004_leaderboard_view.sql
-- Leaderboard aggregation view
-- ============================================================

create or replace view public.leaderboard as
select
  u.user_id,
  u.name,
  u.territory,
  coalesce(sum(pl.points_awarded), 0) as total_points,
  coalesce(sum(case when pl.phase = 'phase1' then pl.points_awarded end), 0) as phase1_points,
  coalesce(sum(case when pl.phase = 'phase2' then pl.points_awarded end), 0) as phase2_points,
  coalesce(sum(case when pl.phase = 'phase3' then pl.points_awarded end), 0) as phase3_points,
  count(distinct case when pl.phase = 'phase3' then pl.trial_id end) as qualified_workshops,
  count(distinct pl.trial_id) as qualified_trials
from public.users u
left join public.points_ledger pl on pl.user_id = u.user_id
where u.role = 'rsm'
group by u.user_id, u.name, u.territory
order by
  total_points desc,
  phase3_points desc,
  phase2_points desc;
