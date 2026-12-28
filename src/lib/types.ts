import type { LangCode } from "./languages";
import type { RepairStatus, UserRole } from "./schemas";

export interface Workshop {
  id: string;
  code: string;
  name: string;
  location: string | null;
  is_sample: boolean;
  created_at: string;
}

export interface UserRecord {
  id: string;
  workshop_id: string;
  name: string;
  role: UserRole;
  pin_hash: string;
  preferred_lang: LangCode;
  is_sample: boolean;
  created_at: string;
  phone?: string | null;
  shift?: string | null;
  is_active?: boolean;
  failed_attempts?: number;
  locked_until?: string | null;
}

export interface SessionUser {
  userId: string;
  workshopId: string;
  workshopCode: string;
  workshopName: string;
  name: string;
  role: UserRole;
  preferredLang: LangCode;
  isBetaTester?: boolean;
}

export interface Machine {
  id: string;
  workshop_id: string;
  name: string;
  model_info: string | null;
  location_bay: string | null;
  qr_id: string;
  is_sample: boolean;
  created_at: string;
}

export interface RepairMediaItem {
  path: string;
  mime: string;
  kind: "photo" | "video";
  caption?: string | null;
  uploaded_at: string;
}

export interface RepairRecord {
  id: string;
  record_code: string;
  workshop_id: string;
  machine_id: string;
  machine_name?: string;
  symptom: string | null;
  cause: string | null;
  fix: string | null;
  parts: string[];
  downtime_minutes: number | null;
  language: string;
  transcript: string;
  audio_path: string | null;
  audio_mime: string | null;
  technician_id: string;
  technician_name: string;
  status: RepairStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  consent_given: boolean;
  is_sample: boolean;
  created_at: string;
  noticed_first?: string | null;
  ruled_out?: string | null;
  beginner_pitfall?: string | null;
  sound_audio_path?: string | null;
  sound_audio_mime?: string | null;
  needs_review?: boolean;
  review_reason?: string | null;
  is_dangerous?: boolean;
  danger_warning?: string | null;
  danger_contact_name?: string | null;
  danger_contact_phone?: string | null;
  trained_user_ids?: string[];
  media_items?: RepairMediaItem[];
  version?: number;
  updated_at?: string;
}

export interface RepairTranslation {
  id: string;
  repair_id: string;
  workshop_id: string;
  target_lang: LangCode;
  symptom_tx: string | null;
  cause_tx: string | null;
  fix_tx: string | null;
  parts_tx: string | null;
  safety_tx: string;
  tts_audio_path: string | null;
  tts_audio_mime: string | null;
  created_at: string;
  noticed_first_tx?: string | null;
  ruled_out_tx?: string | null;
  beginner_pitfall_tx?: string | null;
}

export interface OpenFault {
  id: string;
  workshop_id: string;
  machine_id: string;
  machine_name?: string;
  reported_by: string;
  reporter_name: string;
  language: LangCode;
  query_text: string;
  status: "open" | "resolved";
  resolved_repair_id: string | null;
  created_at: string;
  assigned_to?: string | null;
  assigned_name?: string | null;
  severity?: "low" | "medium" | "high" | "critical";
  sla_due_at?: string | null;
  resolution_note?: string | null;
}

export type TelemetryCapability =
  | "stt"
  | "extract"
  | "match"
  | "translate"
  | "tts"
  | "probe";

export interface SarvamTelemetryEntry {
  id: string;
  workshop_id: string;
  capability: TelemetryCapability;
  endpoint: string;
  model: string;
  request_id: string | null;
  http_status: number | null;
  latency_ms: number;
  ok: boolean;
  fallback_used: boolean;
  error_code: string | null;
  language_pair: string | null;
  meta: Record<string, string | number | boolean | null>;
  created_at: string;
}

export type FeedbackCapability =
  | "stt"
  | "extract"
  | "match"
  | "translate"
  | "tts"
  | "overall";

export interface BetaFeedbackEntry {
  id: string;
  workshop_id: string;
  user_id: string;
  user_name: string;
  capability: FeedbackCapability;
  rating: 1 | -1;
  tag: string | null;
  comment: string | null;
  model: string | null;
  request_id: string | null;
  repair_code: string | null;
  created_at: string;
}

export interface WorkshopSettings {
  workshop_id: string;
  downtime_rate_per_hour: number;
  currency_symbol: string;
  updated_at: string;
  brand_name?: string | null;
  brand_primary_color?: string | null;
  brand_accent_color?: string | null;
  brand_logo_url?: string | null;
  plan_tier?: "starter" | "growth" | "oem";
  max_machines?: number;
  monthly_api_quota?: number;
  digest_recipient?: string | null;
  webhook_url?: string | null;
  webhook_secret?: string | null;
  baseline_mttr_minutes?: number;
}

export interface SparePartRecord {
  id: string;
  workshop_id: string;
  name: string;
  normalized_name: string;
  sku: string | null;
  in_stock: boolean;
  quantity: number;
  min_stock: number;
  unit_cost: number | null;
  notes: string | null;
  used_count?: number;
  machines_used?: string[];
  last_used_at?: string | null;
  updated_at: string;
}

export interface TrainingAttempt {
  id: string;
  workshop_id: string;
  user_id: string;
  user_name: string;
  repair_id: string;
  record_code: string;
  language: string;
  worker_answer: string;
  score: number;
  safety_mentioned: boolean;
  matched_points: string[];
  missed_points: string[];
  coach_feedback: string;
  created_at: string;
}

export interface RepeatFaultAlert {
  machine_id: string;
  machine_name: string;
  qr_id: string;
  fault_label: string;
  occurrences_30d: number;
  record_codes: string[];
  latest_at: string;
}

export interface ExpertGapItem {
  machine_id: string;
  machine_name: string;
  qr_id: string;
  repair_count: number;
  unique_technicians: number;
  sole_expert: string | null;
  technicians: Array<{ name: string; count: number }>;
  risk_level: "critical" | "no_data" | "healthy";
}

export interface DowntimeCostItem {
  machine_id: string;
  machine_name: string;
  qr_id: string;
  repair_count: number;
  total_minutes: number;
  estimated_cost: number;
}

export interface MatchRejection {
  id: string;
  workshop_id: string;
  machine_id: string;
  repair_id: string;
  record_code: string;
  query_text: string;
  reason: string;
  reported_by: string;
  reporter_name: string;
  status: "pending" | "approved" | "dismissed";
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export interface MachineChange {
  id: string;
  workshop_id: string;
  machine_id: string;
  machine_name?: string;
  change_type: "part" | "machine";
  summary: string;
  created_by: string;
  creator_name: string;
  flagged_count: number;
  created_at: string;
}

export interface RepairVersionRecord {
  id: string;
  workshop_id: string;
  repair_id: string;
  version: number;
  symptom: string | null;
  cause: string | null;
  fix: string | null;
  parts: string[];
  downtime_minutes: number | null;
  noticed_first: string | null;
  ruled_out: string | null;
  beginner_pitfall: string | null;
  edited_by: string | null;
  edited_by_name: string;
  change_note: string | null;
  created_at: string;
}

export interface AuditLogEntry {
  id: string;
  workshop_id: string;
  actor_id: string | null;
  actor_name: string;
  actor_role: string;
  action: string;
  target_type: string;
  target_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface PmSchedule {
  id: string;
  workshop_id: string;
  machine_id: string;
  machine_name?: string;
  title: string;
  interval_days: number;
  next_due_at: string;
  source_fault: string | null;
  assigned_to: string | null;
  status: "active" | "paused" | "completed";
  last_completed_at: string | null;
  created_at: string;
}

export interface TrainingCert {
  id: string;
  workshop_id: string;
  user_id: string;
  user_name: string;
  machine_id: string;
  machine_name: string | null;
  repair_id: string | null;
  score: number;
  passed: boolean;
  issued_at: string;
  expires_at: string;
  revoked: boolean;
}

export interface WebhookDelivery {
  id: string;
  workshop_id: string;
  event_type: string;
  target_url: string;
  http_status: number | null;
  ok: boolean;
  error_text: string | null;
  payload: Record<string, unknown>;
  created_at: string;
}

export interface BillingRecord {
  id: string;
  workshop_id: string;
  plan_tier: "starter" | "growth" | "oem";
  amount_inr: number;
  status: "created" | "paid" | "failed";
  provider_order_id: string | null;
  provider_payment_id: string | null;
  created_at: string;
}

export interface PlantLink {
  id: string;
  group_id: string;
  workshop_id: string;
  workshop_code: string;
  workshop_name: string;
  created_at: string;
}

export interface PlantGroup {
  id: string;
  name: string;
  owner_workshop_id: string;
  created_at: string;
  plants?: PlantLink[];
}
