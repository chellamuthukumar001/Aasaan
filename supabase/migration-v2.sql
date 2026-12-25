-- =============================================================================
-- Aasaan (ஆசான்) — Migration V2 (Safe to run on existing Supabase DB)
-- Adds: workshop_settings (downtime hourly cost), spare_parts (stock tracking),
--       training_attempts (worker practice history) + RLS policies.
-- =============================================================================

create table if not exists public.workshop_settings (
  workshop_id uuid primary key references public.workshops(id) on delete cascade,
  downtime_rate_per_hour numeric(12, 2) not null default 1500,
  currency_symbol text not null default '₹',
  updated_by uuid references public.users(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.spare_parts (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  name text not null,
  normalized_name text not null,
  sku text,
  in_stock boolean not null default true,
  quantity integer not null default 1 check (quantity >= 0),
  min_stock integer not null default 1 check (min_stock >= 0),
  unit_cost numeric(12, 2),
  notes text,
  updated_at timestamptz not null default now(),
  unique (workshop_id, normalized_name)
);

create table if not exists public.training_attempts (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  user_id uuid not null references public.users(id),
  user_name text not null,
  repair_id uuid not null references public.repairs(id) on delete cascade,
  record_code text not null,
  language text not null default 'en-IN',
  worker_answer text not null,
  score integer not null check (score >= 0 and score <= 100),
  safety_mentioned boolean not null default false,
  matched_points text[] not null default '{}',
  missed_points text[] not null default '{}',
  coach_feedback text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_spare_parts_workshop on public.spare_parts (workshop_id, normalized_name);
create index if not exists idx_training_workshop on public.training_attempts (workshop_id, created_at desc);

alter table public.workshop_settings enable row level security;
alter table public.spare_parts enable row level security;
alter table public.training_attempts enable row level security;
