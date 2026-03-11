-- ============================================================
-- 001_initial_schema.sql
-- Core tables for Enzara TruField
-- ============================================================

-- Users (mirrors auth.users)
create table if not exists public.users (
  user_id    uuid primary key default gen_random_uuid(),
  name       text not null,
  email      text unique not null,
  role       text not null check (role in ('rsm', 'admin')),
  territory  text,
  status     text default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz default now()
);

-- Retailers
create table if not exists public.retailers (
  retailer_id     uuid primary key default gen_random_uuid(),
  retailer_name   text not null,
  location_name   text,
  address         text,
  state           text,
  crop_specialist text,
  assigned_rsm_id uuid references public.users(user_id),
  assigned_fsa_id uuid references public.users(user_id),
  created_at      timestamptz default now()
);

-- Growers
create table if not exists public.growers (
  grower_id     uuid primary key default gen_random_uuid(),
  grower_name   text not null,
  farm_name     text,
  contact_phone text,
  contact_email text,
  retailer_id   uuid references public.retailers(retailer_id),
  created_at    timestamptz default now()
);

-- Trials
create table if not exists public.trials (
  trial_id         uuid primary key default gen_random_uuid(),
  retailer_id      uuid references public.retailers(retailer_id),
  grower_id        uuid references public.growers(grower_id),
  assigned_rsm_id  uuid references public.users(user_id),
  assigned_fsa_id  uuid references public.users(user_id),
  field_name       text,
  field_location   text,
  lat_long         text,
  trial_type       text,
  application_date date,
  planting_date    date,
  status           text default 'active' check (status in ('active', 'completed', 'cancelled')),
  created_at       timestamptz default now()
);

-- Phase 1 Submissions
create table if not exists public.phase1_submissions (
  phase1_id                    uuid primary key default gen_random_uuid(),
  trial_id                     uuid references public.trials(trial_id) unique,
  retailer_awareness_confirmed boolean default false,
  retail_location_confirmed    boolean default false,
  crop_specialist_confirmed    boolean default false,
  field_location_confirmed     boolean default false,
  application_rate_confirmed   boolean default false,
  grower_count                 int default 0,
  qualified_flag               boolean default false,
  submitted_at                 timestamptz
);

-- Phase 2 Submissions
create table if not exists public.phase2_submissions (
  phase2_id                  uuid primary key default gen_random_uuid(),
  trial_id                   uuid references public.trials(trial_id) unique,
  visit1_date                date,
  visit2_date                date,
  photo_submission_complete  boolean default false,
  emergence_check_complete   boolean default false,
  stand_count_delta          numeric,
  retailer_observation       text,
  qualified_flag             boolean default false,
  submitted_at               timestamptz
);

-- Phase 3 Workshops
create table if not exists public.phase3_workshops (
  workshop_id               uuid primary key default gen_random_uuid(),
  trial_id                  uuid references public.trials(trial_id) unique,
  retailer_id               uuid references public.retailers(retailer_id),
  workshop_date             date,
  rsm_present               boolean default false,
  fsa_present               boolean default false,
  retail_specialist_present boolean default false,
  grower_present            boolean default false,
  results_review_complete   boolean default false,
  qualified_flag            boolean default false
);

-- Assets (photos)
create table if not exists public.assets (
  asset_id     uuid primary key default gen_random_uuid(),
  trial_id     uuid references public.trials(trial_id),
  phase        text check (phase in ('phase1', 'phase2', 'phase3')),
  asset_type   text default 'photo',
  capture_date date,
  uploaded_by  uuid references public.users(user_id),
  file_url     text not null,
  caption      text,
  created_at   timestamptz default now()
);

-- Points Ledger (append-only)
create table if not exists public.points_ledger (
  points_id      uuid primary key default gen_random_uuid(),
  user_id        uuid references public.users(user_id),
  trial_id       uuid references public.trials(trial_id),
  phase          text check (phase in ('phase1', 'phase2', 'phase3')),
  points_awarded int not null,
  reason         text,
  awarded_date   timestamptz default now()
);

-- Unique constraint: one points row per (user, trial, phase)
alter table public.points_ledger
  add constraint unique_user_trial_phase unique (user_id, trial_id, phase);
