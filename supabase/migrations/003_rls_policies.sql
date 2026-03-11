-- ============================================================
-- 003_rls_policies.sql
-- Row Level Security for all tables
-- ============================================================

-- Enable RLS on every table
alter table public.users           enable row level security;
alter table public.retailers       enable row level security;
alter table public.growers         enable row level security;
alter table public.trials          enable row level security;
alter table public.phase1_submissions enable row level security;
alter table public.phase2_submissions enable row level security;
alter table public.phase3_workshops   enable row level security;
alter table public.assets          enable row level security;
alter table public.points_ledger   enable row level security;

-- ─── Helper: is current user an admin? ───────────────────────
create or replace function public.is_admin()
returns boolean as $$
  select exists (
    select 1 from public.users
    where user_id = auth.uid() and role = 'admin'
  );
$$ language sql security definer stable;

-- ─── users ───────────────────────────────────────────────────
create policy "users_select_own_or_admin" on public.users
  for select using (user_id = auth.uid() or public.is_admin());

create policy "users_update_own" on public.users
  for update using (user_id = auth.uid());

create policy "admin_manage_users" on public.users
  for all using (public.is_admin());

-- ─── retailers ───────────────────────────────────────────────
-- RSMs see retailers assigned to them; admins see all
create policy "retailers_select" on public.retailers
  for select using (
    assigned_rsm_id = auth.uid() or public.is_admin()
  );

create policy "retailers_insert_admin" on public.retailers
  for insert with check (public.is_admin());

create policy "retailers_update_admin" on public.retailers
  for update using (public.is_admin());

-- ─── growers ─────────────────────────────────────────────────
-- RSMs see growers linked to their retailers
create policy "growers_select" on public.growers
  for select using (
    public.is_admin() or
    exists (
      select 1 from public.retailers r
      where r.retailer_id = growers.retailer_id
        and r.assigned_rsm_id = auth.uid()
    )
  );

create policy "growers_insert_rsm_or_admin" on public.growers
  for insert with check (
    public.is_admin() or
    exists (
      select 1 from public.retailers r
      where r.retailer_id = growers.retailer_id
        and r.assigned_rsm_id = auth.uid()
    )
  );

create policy "growers_update_admin" on public.growers
  for update using (public.is_admin());

-- ─── trials ──────────────────────────────────────────────────
create policy "trials_select" on public.trials
  for select using (
    assigned_rsm_id = auth.uid() or public.is_admin()
  );

create policy "trials_insert_own" on public.trials
  for insert with check (assigned_rsm_id = auth.uid());

create policy "trials_update_own_or_admin" on public.trials
  for update using (
    assigned_rsm_id = auth.uid() or public.is_admin()
  );

-- ─── phase1_submissions ──────────────────────────────────────
create policy "phase1_select" on public.phase1_submissions
  for select using (
    public.is_admin() or
    exists (
      select 1 from public.trials t
      where t.trial_id = phase1_submissions.trial_id
        and t.assigned_rsm_id = auth.uid()
    )
  );

create policy "phase1_insert_own" on public.phase1_submissions
  for insert with check (
    exists (
      select 1 from public.trials t
      where t.trial_id = phase1_submissions.trial_id
        and t.assigned_rsm_id = auth.uid()
    )
  );

create policy "phase1_update_own" on public.phase1_submissions
  for update using (
    public.is_admin() or
    exists (
      select 1 from public.trials t
      where t.trial_id = phase1_submissions.trial_id
        and t.assigned_rsm_id = auth.uid()
    )
  );

-- ─── phase2_submissions ──────────────────────────────────────
create policy "phase2_select" on public.phase2_submissions
  for select using (
    public.is_admin() or
    exists (
      select 1 from public.trials t
      where t.trial_id = phase2_submissions.trial_id
        and t.assigned_rsm_id = auth.uid()
    )
  );

create policy "phase2_insert_own" on public.phase2_submissions
  for insert with check (
    exists (
      select 1 from public.trials t
      where t.trial_id = phase2_submissions.trial_id
        and t.assigned_rsm_id = auth.uid()
    )
  );

create policy "phase2_update_own" on public.phase2_submissions
  for update using (
    public.is_admin() or
    exists (
      select 1 from public.trials t
      where t.trial_id = phase2_submissions.trial_id
        and t.assigned_rsm_id = auth.uid()
    )
  );

-- ─── phase3_workshops ────────────────────────────────────────
create policy "phase3_select" on public.phase3_workshops
  for select using (
    public.is_admin() or
    exists (
      select 1 from public.trials t
      where t.trial_id = phase3_workshops.trial_id
        and t.assigned_rsm_id = auth.uid()
    )
  );

create policy "phase3_insert_own" on public.phase3_workshops
  for insert with check (
    exists (
      select 1 from public.trials t
      where t.trial_id = phase3_workshops.trial_id
        and t.assigned_rsm_id = auth.uid()
    )
  );

create policy "phase3_update_own" on public.phase3_workshops
  for update using (
    public.is_admin() or
    exists (
      select 1 from public.trials t
      where t.trial_id = phase3_workshops.trial_id
        and t.assigned_rsm_id = auth.uid()
    )
  );

-- ─── assets ──────────────────────────────────────────────────
create policy "assets_select" on public.assets
  for select using (
    public.is_admin() or
    exists (
      select 1 from public.trials t
      where t.trial_id = assets.trial_id
        and t.assigned_rsm_id = auth.uid()
    )
  );

create policy "assets_insert_own" on public.assets
  for insert with check (
    uploaded_by = auth.uid() and
    exists (
      select 1 from public.trials t
      where t.trial_id = assets.trial_id
        and t.assigned_rsm_id = auth.uid()
    )
  );

-- ─── points_ledger ───────────────────────────────────────────
create policy "points_read_own" on public.points_ledger
  for select using (user_id = auth.uid() or public.is_admin());

-- Only service_role (Edge Functions) may insert
create policy "points_insert_service_role" on public.points_ledger
  for insert with check (auth.role() = 'service_role');
