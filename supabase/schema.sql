-- =============================================================================
-- Aasaan (ஆசான்) — Supabase Postgres Schema
-- Run this in Supabase SQL Editor. Creates tables, indexes, RLS, and storage.
-- =============================================================================

create extension if not exists "pgcrypto";

-- 1. Workshops (tenant boundary)
create table if not exists public.workshops (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code)),
  name text not null,
  location text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

-- 2. Users (scoped to a single workshop; unique PIN per workshop)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  name text not null,
  role text not null check (role in ('technician', 'worker', 'owner')),
  pin_hash text not null,
  preferred_lang text not null default 'ta-IN',
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  unique (workshop_id, name)
);

-- 3. Machines (with printable QR ID)
create table if not exists public.machines (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  name text not null,
  model_info text,
  location_bay text,
  qr_id text not null unique,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

-- 4. Repairs (core knowledge records)
create table if not exists public.repairs (
  id uuid primary key default gen_random_uuid(),
  record_code text not null unique, -- e.g. FIX-1042 (short citation ID)
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  machine_id uuid not null references public.machines(id) on delete cascade,
  symptom text,
  cause text,
  fix text,
  parts text[] not null default '{}',
  downtime_minutes integer check (downtime_minutes is null or downtime_minutes >= 0),
  language text not null default 'ta-IN',
  transcript text not null,
  audio_path text,
  audio_mime text,
  technician_id uuid not null references public.users(id),
  technician_name text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references public.users(id),
  reviewed_at timestamptz,
  review_note text,
  consent_given boolean not null default false,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

-- 5. Cached Translations + Bulbul TTS Audio
create table if not exists public.repair_translations (
  id uuid primary key default gen_random_uuid(),
  repair_id uuid not null references public.repairs(id) on delete cascade,
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  target_lang text not null,
  symptom_tx text,
  cause_tx text,
  fix_tx text,
  parts_tx text,
  safety_tx text not null,
  tts_audio_path text,
  tts_audio_mime text,
  created_at timestamptz not null default now(),
  unique (repair_id, target_lang)
);

-- 6. Open Faults (closed-loop escalation when no past fix is found)
create table if not exists public.open_faults (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  machine_id uuid not null references public.machines(id) on delete cascade,
  reported_by uuid not null references public.users(id),
  reporter_name text not null,
  language text not null default 'hi-IN',
  query_text text not null,
  status text not null default 'open' check (status in ('open', 'resolved')),
  resolved_repair_id uuid references public.repairs(id),
  created_at timestamptz not null default now()
);

-- Indexes for fast tenant-scoped queries
create index if not exists idx_users_workshop on public.users (workshop_id);
create index if not exists idx_machines_workshop on public.machines (workshop_id);
create index if not exists idx_repairs_lookup on public.repairs (workshop_id, machine_id, status, created_at desc);
create index if not exists idx_open_faults_workshop on public.open_faults (workshop_id, status, created_at desc);

-- 7. Sarvam Beta Telemetry (privacy-safe: NO audio, NO transcripts, NO PII)
create table if not exists public.sarvam_telemetry (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  capability text not null check (capability in ('stt', 'extract', 'match', 'translate', 'tts', 'probe')),
  endpoint text not null,
  model text not null,
  request_id text,
  http_status integer,
  latency_ms integer not null,
  ok boolean not null,
  fallback_used boolean not null default false,
  error_code text,
  language_pair text,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- 8. Beta Tester Feedback (human quality ratings tied to Sarvam request_ids)
create table if not exists public.beta_feedback (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  user_id uuid not null references public.users(id),
  user_name text not null,
  capability text not null check (capability in ('stt', 'extract', 'match', 'translate', 'tts', 'overall')),
  rating smallint not null check (rating in (-1, 1)),
  tag text,
  comment text,
  model text,
  request_id text,
  repair_code text,
  created_at timestamptz not null default now()
);

create index if not exists idx_telemetry_workshop on public.sarvam_telemetry (workshop_id, created_at desc);
create index if not exists idx_beta_feedback_workshop on public.beta_feedback (workshop_id, created_at desc);

-- =============================================================================
-- Row Level Security (Defense-in-Depth)
-- Next.js server routes use SUPABASE_SERVICE_ROLE_KEY after verifying the signed
-- HttpOnly session cookie AND strictly filtering by session.workshopId.
-- Direct anon / authenticated access is locked down by default.
-- =============================================================================
alter table public.workshops enable row level security;
alter table public.users enable row level security;
alter table public.machines enable row level security;
alter table public.repairs enable row level security;
alter table public.repair_translations enable row level security;
alter table public.open_faults enable row level security;
alter table public.sarvam_telemetry enable row level security;
alter table public.beta_feedback enable row level security;

-- Create private storage bucket for recordings & cached TTS MP3s
insert into storage.buckets (id, name, public)
values ('aasaan-media', 'aasaan-media', false)
on conflict (id) do nothing;
