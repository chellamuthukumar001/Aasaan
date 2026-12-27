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
