import { z } from "zod";
import { ALL_LANG_CODES } from "./languages";

export const UserRoleSchema = z.enum(["technician", "worker", "owner"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const RepairStatusSchema = z.enum(["pending", "approved", "rejected"]);
export type RepairStatus = z.infer<typeof RepairStatusSchema>;

export const LangCodeSchema = z.enum(ALL_LANG_CODES);

// Strict extraction schema matching the Repair contract.
// Anything not explicitly spoken MUST be null (never invented).
export const RepairExtractionSchema = z.object({
  machine: z.string().trim().min(1).nullable(),
  symptom: z.string().trim().min(1).nullable(),
  cause: z.string().trim().min(1).nullable(),
  fix: z.string().trim().min(1).nullable(),
  parts: z.array(z.string().trim().min(1)).default([]),
  downtime_minutes: z
    .number()
    .finite()
    .nonnegative()
    .max(10080)
    .transform((n) => Math.round(n))
    .nullable(),
  language: z.string().trim().min(2).max(16).nullable(),
  transcript: z.string().trim().min(1),
});

export type RepairExtraction = z.infer<typeof RepairExtractionSchema>;

export const SaveRepairSchema = z.object({
  machine_id: z.string().min(1),
  symptom: z.string().trim().max(500).nullable().optional(),
  cause: z.string().trim().max(500).nullable().optional(),
  fix: z.string().trim().max(1000).nullable().optional(),
  parts: z.array(z.string().trim().min(1).max(120)).max(25).default([]),
  downtime_minutes: z
    .number()
    .int()
    .nonnegative()
    .max(10080)
    .nullable()
    .optional(),
  language: LangCodeSchema.default("ta-IN"),
  transcript: z.string().trim().min(1).max(3000),
  audio_path: z.string().trim().max(300).nullable().optional(),
  audio_mime: z.string().trim().max(100).nullable().optional(),
  consent_given: z.literal(true, {
    message: "Voice recording consent is required before saving.",
  }),
  resolve_fault_id: z.string().trim().min(1).nullable().optional(),
  noticed_first: z.string().trim().max(500).nullable().optional(),
  ruled_out: z.string().trim().max(500).nullable().optional(),
  beginner_pitfall: z.string().trim().max(500).nullable().optional(),
  sound_audio_path: z.string().trim().max(300).nullable().optional(),
  sound_audio_mime: z.string().trim().max(100).nullable().optional(),
  /** When true (e.g. Retirement Mode / guided interview), always save as `pending` draft even for owners. */
  force_pending: z.boolean().optional(),
  media_items: z
    .array(
      z.object({
        path: z.string().trim().min(1).max(300),
        mime: z.string().trim().min(1).max(100),
        kind: z.enum(["photo", "video"]),
        caption: z.string().trim().max(200).nullable().optional(),
        uploaded_at: z.string().trim().min(1),
      })
    )
    .max(5)
    .optional(),
});

export const MatchOutputSchema = z.object({
  query_english: z.string().trim().optional(),
  matches: z
    .array(
      z.object({
        record_id: z.string().trim().min(1),
        confidence: z.enum(["high", "medium", "low"]),
        reason: z.string().trim().max(240).optional().default(""),
      })
    )
    .max(3),
  uncertain: z.boolean(),
});

export type MatchOutput = z.infer<typeof MatchOutputSchema>;

export const LoginSchema = z.object({
  workshop_code: z
    .string()
    .trim()
    .min(2)
    .max(20)
    .transform((s) => s.toUpperCase()),
  pin: z.string().trim().regex(/^\d{4,6}$/, "PIN must be 4–6 digits."),
});

export const CreateMachineSchema = z.object({
  name: z.string().trim().min(2).max(100),
  model_info: z.string().trim().max(120).nullable().optional(),
  location_bay: z.string().trim().max(60).nullable().optional(),
  qr_id: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, "QR ID can only contain letters, numbers, - and _.")
    .transform((s) => s.toUpperCase())
    .optional(),
});

export const UpdateRepairStatusSchema = z.object({
  status: z.enum(["approved", "rejected"]),
  review_note: z.string().trim().max(300).nullable().optional(),
});

export const CreateOpenFaultSchema = z.object({
  machine_id: z.string().min(1),
  language: LangCodeSchema.default("hi-IN"),
  query_text: z.string().trim().min(2).max(500),
});

export const BetaFeedbackSchema = z.object({
  capability: z.enum([
    "stt",
    "extract",
    "match",
    "translate",
    "tts",
    "overall",
  ]),
  rating: z.union([z.literal(1), z.literal(-1)]),
  tag: z.string().trim().max(60).nullable().optional(),
  comment: z.string().trim().max(500).nullable().optional(),
  model: z.string().trim().max(80).nullable().optional(),
  request_id: z.string().trim().max(120).nullable().optional(),
  repair_code: z.string().trim().max(40).nullable().optional(),
});

export const UpdateWorkshopSettingsSchema = z.object({
  downtime_rate_per_hour: z.number().finite().min(0).max(1000000),
  currency_symbol: z.string().trim().min(1).max(4).default("₹"),
  brand_name: z.string().trim().max(80).nullable().optional(),
  brand_primary_color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .nullable()
    .optional(),
  brand_accent_color: z
    .string()
    .trim()
    .regex(/^#[0-9A-Fa-f]{6}$/)
    .nullable()
    .optional(),
  brand_logo_url: z.string().trim().max(400).nullable().optional(),
  digest_recipient: z.string().trim().max(160).nullable().optional(),
  webhook_url: z.string().trim().url().max(400).nullable().optional().or(z.literal("")),
  webhook_secret: z.string().trim().max(160).nullable().optional(),
  baseline_mttr_minutes: z.number().int().min(5).max(1440).optional(),
});

export const UpsertSparePartSchema = z.object({
  name: z.string().trim().min(1).max(120),
  sku: z.string().trim().max(60).nullable().optional(),
  in_stock: z.boolean(),
  quantity: z.number().int().min(0).max(100000).default(1),
  min_stock: z.number().int().min(0).max(10000).default(1),
  unit_cost: z.number().finite().min(0).max(10000000).nullable().optional(),
  notes: z.string().trim().max(300).nullable().optional(),
});

export const TrainingEvaluateSchema = z.object({
  repair_id: z.string().min(1),
  worker_answer: z.string().trim().min(3).max(1500),
  language: LangCodeSchema.default("en-IN"),
});

export const TrainingEvalOutputSchema = z.object({
  score: z.number().finite().min(0).max(100).transform((n) => Math.round(n)),
  safety_mentioned: z.boolean(),
  matched_points: z.array(z.string().trim().min(1)).max(5).default([]),
  missed_points: z.array(z.string().trim().min(1)).max(5).default([]),
  coach_feedback: z.string().trim().min(1).max(500),
});

export const CreateMatchRejectionSchema = z.object({
  machine_id: z.string().min(1),
  repair_id: z.string().min(1),
  record_code: z.string().trim().min(1).max(40),
  query_text: z.string().trim().min(2).max(1000),
  reason: z.string().trim().min(3).max(500),
});

export const ReviewMatchRejectionSchema = z.object({
  status: z.enum(["approved", "dismissed"]),
});

export const CreateMachineChangeSchema = z.object({
  machine_id: z.string().min(1),
  change_type: z.enum(["part", "machine"]),
  summary: z.string().trim().min(3).max(400),
});

export const UpdateRepairDangerSchema = z.object({
  is_dangerous: z.boolean(),
  danger_warning: z.string().trim().max(400).nullable().optional(),
  danger_contact_name: z.string().trim().max(120).nullable().optional(),
  danger_contact_phone: z.string().trim().max(40).nullable().optional(),
  trained_user_ids: z.array(z.string().trim().min(1)).max(100).default([]),
});

export const EditRepairSchema = z.object({
  symptom: z.string().trim().max(500).nullable().optional(),
  cause: z.string().trim().max(500).nullable().optional(),
  fix: z.string().trim().max(1000).nullable().optional(),
  parts: z.array(z.string().trim().min(1).max(120)).max(25).optional(),
  downtime_minutes: z.number().int().nonnegative().max(10080).nullable().optional(),
  noticed_first: z.string().trim().max(500).nullable().optional(),
  ruled_out: z.string().trim().max(500).nullable().optional(),
  beginner_pitfall: z.string().trim().max(500).nullable().optional(),
  change_note: z.string().trim().max(300).nullable().optional(),
});

export const CreateStaffUserSchema = z.object({
  name: z.string().trim().min(2).max(80),
  role: UserRoleSchema,
  pin: z.string().trim().regex(/^\d{4,6}$/, "PIN must be 4–6 digits."),
  preferred_lang: LangCodeSchema.default("en-IN"),
  phone: z.string().trim().max(24).nullable().optional(),
  shift: z.string().trim().max(40).default("General"),
});

export const UpdateStaffUserSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  role: UserRoleSchema.optional(),
  pin: z.string().trim().regex(/^\d{4,6}$/).optional(),
  preferred_lang: LangCodeSchema.optional(),
  phone: z.string().trim().max(24).nullable().optional(),
  shift: z.string().trim().max(40).optional(),
  is_active: z.boolean().optional(),
});

export const CreatePmScheduleSchema = z.object({
  machine_id: z.string().min(1),
  title: z.string().trim().min(3).max(160),
  interval_days: z.number().int().min(1).max(365).default(30),
  source_fault: z.string().trim().max(200).nullable().optional(),
  assigned_to: z.string().trim().max(80).nullable().optional(),
});

export const UpdatePmScheduleSchema = z.object({
  action: z.enum(["complete", "pause", "resume"]),
});

export const IssueCertSchema = z.object({
  user_id: z.string().min(1),
  machine_id: z.string().min(1),
  repair_id: z.string().nullable().optional(),
  score: z.number().int().min(0).max(100),
  validity_days: z.number().int().min(1).max(730).default(180),
});

export const UpdateFaultSlaSchema = z.object({
  assigned_to: z.string().nullable().optional(),
  assigned_name: z.string().trim().max(80).nullable().optional(),
  severity: z.enum(["low", "medium", "high", "critical"]).optional(),
  sla_hours: z.number().int().min(1).max(168).optional(),
  resolution_note: z.string().trim().max(300).nullable().optional(),
  status: z.enum(["open", "resolved"]).optional(),
});
