-- =============================================================================
-- Aasaan — Migration V4 (Additive, Safe to Run After schema.sql & migration-v3.sql)
-- Covers P0 / P1 / P2 SaaS & Enterprise features (#1–#22)
-- =============================================================================

-- #1 Repair photos/short video clips & #12 Version number
alter table public.repairs
  add column if not exists media_items jsonb not null default '[]'::jsonb,
  add column if not exists version integer not null default 1,
  add column if not exists updated_at timestamptz not null default now();

-- #4 Individual staff auth metadata (#21 Admin panel)
alter table public.users
  add column if not exists phone text,
  add column if not exists shift text default 'General',
  add column if not exists is_active boolean not null default true,
  add column if not exists failed_attempts integer not null default 0,
  add column if not exists locked_until timestamptz;

-- #20 Ticket SLA & assignment extensions on open_faults
alter table public.open_faults
  add column if not exists assigned_to uuid references public.users(id),
  add column if not exists assigned_name text,
  add column if not exists severity text not null default 'medium' check (severity in ('low', 'medium', 'high', 'critical')),
  add column if not exists sla_due_at timestamptz,
  add column if not exists resolution_note text;

-- #16 White-label OEM, #3 Digest, #7 Baseline MTTR, #18 ERP Webhook, #19 Billing plan
alter table public.workshop_settings
  add column if not exists brand_name text,
  add column if not exists brand_primary_color text,
  add column if not exists brand_accent_color text,
  add column if not exists brand_logo_url text,
  add column if not exists plan_tier text not null default 'starter' check (plan_tier in ('starter', 'growth', 'oem')),
  add column if not exists max_machines integer not null default 15,
  add column if not exists monthly_api_quota integer not null default 2000,
  add column if not exists digest_recipient text,
  add column if not exists webhook_url text,
  add column if not exists webhook_secret text,
  add column if not exists baseline_mttr_minutes integer not null default 90;

-- #12 Repair Version History
create table if not exists public.repair_versions (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  repair_id uuid not null references public.repairs(id) on delete cascade,
  version integer not null,
  symptom text,
  cause text,
  fix text,
  parts jsonb not null default '[]'::jsonb,
  downtime_minutes integer,
  noticed_first text,
  ruled_out text,
  beginner_pitfall text,
  edited_by uuid references public.users(id),
  edited_by_name text not null,
  change_note text,
  created_at timestamptz not null default now()
);
create index if not exists idx_repair_versions_lookup on public.repair_versions (workshop_id, repair_id, version desc);
alter table public.repair_versions enable row level security;

-- #4 Immutable Audit Logs
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  actor_id text,
  actor_name text not null,
  actor_role text not null,
  action text not null,
  target_type text not null,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_logs_ws on public.audit_logs (workshop_id, created_at desc);
alter table public.audit_logs enable row level security;

-- #6 Preventive Maintenance Reminders
create table if not exists public.pm_schedules (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  machine_id uuid not null references public.machines(id) on delete cascade,
  title text not null,
  interval_days integer not null default 30,
  next_due_at timestamptz not null,
  source_fault text,
  assigned_to text,
  status text not null default 'active' check (status in ('active', 'paused', 'completed')),
  last_completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_pm_schedules_ws on public.pm_schedules (workshop_id, next_due_at asc);
alter table public.pm_schedules enable row level security;

-- #9 Training Certificates & Danger Stop Expiry
create table if not exists public.training_certs (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  user_name text not null,
  machine_id uuid not null references public.machines(id) on delete cascade,
  machine_name text,
  repair_id uuid references public.repairs(id) on delete set null,
  score integer not null,
  passed boolean not null default false,
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked boolean not null default false
);
create index if not exists idx_training_certs_ws on public.training_certs (workshop_id, user_id, machine_id);
alter table public.training_certs enable row level security;

-- #18 Outbound ERP/Tally/Zoho/CMMS Webhook Delivery Log
create table if not exists public.webhook_deliveries (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  event_type text not null,
  target_url text not null,
  http_status integer,
  ok boolean not null default false,
  error_text text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_webhook_deliveries_ws on public.webhook_deliveries (workshop_id, created_at desc);
alter table public.webhook_deliveries enable row level security;

-- #19 Billing & Monthly API Usage Metering
create table if not exists public.billing_records (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  plan_tier text not null,
  amount_inr integer not null,
  status text not null check (status in ('created', 'paid', 'failed')),
  provider_order_id text,
  provider_payment_id text,
  created_at timestamptz not null default now()
);
create index if not exists idx_billing_records_ws on public.billing_records (workshop_id, created_at desc);
alter table public.billing_records enable row level security;

create table if not exists public.api_usage_monthly (
  id uuid primary key default gen_random_uuid(),
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  month_key text not null,
  calls_count integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (workshop_id, month_key)
);
alter table public.api_usage_monthly enable row level security;

-- #15 Multi-Plant / Fleet Links
create table if not exists public.plant_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_workshop_id uuid not null references public.workshops(id) on delete cascade,
  created_at timestamptz not null default now()
);
create table if not exists public.workshop_plant_links (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.plant_groups(id) on delete cascade,
  workshop_id uuid not null references public.workshops(id) on delete cascade,
  workshop_code text not null,
  workshop_name text not null,
  created_at timestamptz not null default now(),
  unique (group_id, workshop_id)
);
alter table public.plant_groups enable row level security;
alter table public.workshop_plant_links enable row level security;
