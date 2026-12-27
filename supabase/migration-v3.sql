-- =============================================================================
-- Aasaan — Migration V3 (Additive, Safe to Run on Existing Supabase DB)
-- Feature 1: Expert's three questions (repairs + repair_translations)
-- =============================================================================

alter table public.repairs
  add column if not exists noticed_first text,
  add column if not exists ruled_out text,
  add column if not exists beginner_pitfall text;

alter table public.repair_translations
  add column if not exists noticed_first_tx text,
  add column if not exists ruled_out_tx text,
  add column if not exists beginner_pitfall_tx text;

-- Feature 2: Not this one (owner-approved match rejection notes)
create table if not exists public.match_rejections (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  machine_id uuid not null references public.machines(id) on delete cascade,
  repair_id uuid not null references public.repairs(id) on delete cascade,
  record_code text not null,
  query_text text not null,
  reason text not null,
  reported_by uuid not null references public.users(id),
  reporter_name text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'dismissed')),
  reviewed_by uuid references public.users(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_match_rejections_workshop on public.match_rejections (workshop_id, machine_id, status, created_at desc);
alter table public.match_rejections enable row level security;

-- Feature 3: Sound fingerprint (playback-only machine sound clip; no AI diagnosis)
alter table public.repairs
  add column if not exists sound_audio_path text,
  add column if not exists sound_audio_mime text;

-- Feature 5: Fading knowledge alert (part/machine changes flag older fixes)
alter table public.repairs
  add column if not exists needs_review boolean not null default false,
  add column if not exists review_reason text;

create table if not exists public.machine_changes (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  machine_id uuid not null references public.machines(id) on delete cascade,
  change_type text not null check (change_type in ('part', 'machine')),
  summary text not null,
  created_by uuid not null references public.users(id),
  creator_name text not null,
  flagged_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_machine_changes_workshop on public.machine_changes (workshop_id, machine_id, created_at desc);
alter table public.machine_changes enable row level security;

-- Feature 6: Danger stop (server-enforced safety lockout for untrained workers)
alter table public.repairs
  add column if not exists is_dangerous boolean not null default false,
  add column if not exists danger_warning text,
  add column if not exists danger_contact_name text,
  add column if not exists danger_contact_phone text,
  add column if not exists trained_user_ids text[] not null default '{}';
