-- Add submitted_at to phase3_workshops (matches phase1/phase2 pattern)
alter table public.phase3_workshops
  add column if not exists submitted_at timestamptz;
