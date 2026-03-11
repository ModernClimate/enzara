-- ============================================================
-- 005_storage.sql
-- Supabase Storage bucket and policies for trial assets
-- ============================================================

-- Create the trial-assets bucket (non-public — URLs are signed or served via RLS)
insert into storage.buckets (id, name, public)
values ('trial-assets', 'trial-assets', false)
on conflict (id) do nothing;

-- RSMs can upload to their own trial paths
create policy "rsm_upload_own_trial" on storage.objects
  for insert with check (
    bucket_id = 'trial-assets' and
    auth.uid() is not null and
    exists (
      select 1 from public.trials t
      where t.trial_id::text = (string_to_array(name, '/'))[1]
        and t.assigned_rsm_id = auth.uid()
    )
  );

-- RSMs can read their own trial assets; admins read all
create policy "trial_assets_select" on storage.objects
  for select using (
    bucket_id = 'trial-assets' and (
      public.is_admin() or
      exists (
        select 1 from public.trials t
        where t.trial_id::text = (string_to_array(name, '/'))[1]
          and t.assigned_rsm_id = auth.uid()
      )
    )
  );
