// Database adapter for Aasaan.
// - Production / when SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set:
//   uses Supabase Postgres with strict server-side workshop_id scoping.
// - Local dev fallback (when Supabase env vars are omitted):
//   uses a persistent JSON file at data/local-db.json seeded with clearly labelled SAMPLE DATA.

import crypto from "crypto";
import fs from "fs";
import path from "path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { hashPin } from "./auth";
import { env } from "./env";
import type { LangCode } from "./languages";
import type { RepairStatus, UserRole } from "./schemas";
import type {
  BetaFeedbackEntry,
  FeedbackCapability,
  Machine,
  MachineChange,
  MatchRejection,
  OpenFault,
  RepairRecord,
  RepairTranslation,
  SarvamTelemetryEntry,
  SparePartRecord,
  TelemetryCapability,
  TrainingAttempt,
  UserRecord,
  Workshop,
  WorkshopSettings,
} from "./types";

interface LocalDbShape {
  workshops: Workshop[];
  users: UserRecord[];
  machines: Machine[];
  repairs: RepairRecord[];
  repair_translations: RepairTranslation[];
  open_faults: OpenFault[];
  sarvam_telemetry?: SarvamTelemetryEntry[];
  beta_feedback?: BetaFeedbackEntry[];
  workshop_settings?: WorkshopSettings[];
  spare_parts?: SparePartRecord[];
  training_attempts?: TrainingAttempt[];
  match_rejections?: MatchRejection[];
  machine_changes?: MachineChange[];
}

const LOCAL_DB_PATH = path.join(process.cwd(), "data", "local-db.json");

function getSupabase(): SupabaseClient {
  return createClient(env.supabaseUrl(), env.supabaseServiceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// ---------------------------------------------------------------------------
// Seed data (clearly labelled SAMPLE DATA — includes 2 isolated workshops)
// ---------------------------------------------------------------------------
export const DEMO_IDS = {
  wsShakti: "11111111-1111-4111-8111-111111111101",
  wsVinayaka: "22222222-2222-4222-8222-222222222202",
  uLakshmi: "11111111-1111-4111-8111-222222222201",
  uMurugan: "11111111-1111-4111-8111-222222222202",
  uRajesh: "11111111-1111-4111-8111-222222222203",
  uSuresh: "22222222-2222-4222-8222-222222222201",
  uAmit: "22222222-2222-4222-8222-222222222202",
  mCnc: "11111111-1111-4111-8111-333333333301",
  mLathe: "11111111-1111-4111-8111-333333333302",
  mComp: "11111111-1111-4111-8111-333333333303",
  mPress: "22222222-2222-4222-8222-333333333301",
};

function buildInitialSeed(): LocalDbShape {
  const now = new Date().toISOString();
  const earlier = new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString();
  const twoDaysAgo = new Date(Date.now() - 1000 * 60 * 60 * 50).toISOString();

  return {
    workshops: [
      {
        id: DEMO_IDS.wsShakti,
        code: "SHK01",
        name: "Shakti Precision Works (SAMPLE)",
        location: "Coimbatore, TN",
        is_sample: true,
        created_at: twoDaysAgo,
      },
      {
        id: DEMO_IDS.wsVinayaka,
        code: "VNK02",
        name: "Vinayaka Auto Parts (SAMPLE)",
        location: "Hosur, TN",
        is_sample: true,
        created_at: twoDaysAgo,
      },
    ],
    users: [
      {
        id: DEMO_IDS.uLakshmi,
        workshop_id: DEMO_IDS.wsShakti,
        name: "Lakshmi (Owner)",
        role: "owner",
        pin_hash: hashPin("1111", "aasaan-seed-salt-1111"),
        preferred_lang: "ta-IN",
        is_sample: true,
        created_at: twoDaysAgo,
      },
      {
        id: DEMO_IDS.uMurugan,
        workshop_id: DEMO_IDS.wsShakti,
        name: "Murugan (Tech)",
        role: "technician",
        pin_hash: hashPin("2222", "aasaan-seed-salt-2222"),
        preferred_lang: "ta-IN",
        is_sample: true,
        created_at: twoDaysAgo,
      },
      {
        id: DEMO_IDS.uRajesh,
        workshop_id: DEMO_IDS.wsShakti,
        name: "Rajesh (Worker)",
        role: "worker",
        pin_hash: hashPin("3333", "aasaan-seed-salt-3333"),
        preferred_lang: "hi-IN",
        is_sample: true,
        created_at: twoDaysAgo,
      },
      {
        id: DEMO_IDS.uSuresh,
        workshop_id: DEMO_IDS.wsVinayaka,
        name: "Suresh (Owner)",
        role: "owner",
        pin_hash: hashPin("4444", "aasaan-seed-salt-4444"),
        preferred_lang: "en-IN",
        is_sample: true,
        created_at: twoDaysAgo,
      },
      {
        id: DEMO_IDS.uAmit,
        workshop_id: DEMO_IDS.wsVinayaka,
        name: "Amit (Worker)",
        role: "worker",
        pin_hash: hashPin("5555", "aasaan-seed-salt-5555"),
        preferred_lang: "hi-IN",
        is_sample: true,
        created_at: twoDaysAgo,
      },
    ],
    machines: [
      {
        id: DEMO_IDS.mCnc,
        workshop_id: DEMO_IDS.wsShakti,
        name: "CNC Spindle Mill #1",
        model_info: "Jyoti PX-20",
        location_bay: "Bay A",
        qr_id: "SHK-CNC-01",
        is_sample: true,
        created_at: twoDaysAgo,
      },
      {
        id: DEMO_IDS.mLathe,
        workshop_id: DEMO_IDS.wsShakti,
        name: "Heavy Lathe #2",
        model_info: "Kirloskar Turnmaster",
        location_bay: "Bay B",
        qr_id: "SHK-LAT-02",
        is_sample: true,
        created_at: twoDaysAgo,
      },
      {
        id: DEMO_IDS.mComp,
        workshop_id: DEMO_IDS.wsShakti,
        name: "Air Compressor #3",
        model_info: "ELGi EG-15",
        location_bay: "Utility Room",
        qr_id: "SHK-CMP-03",
        is_sample: true,
        created_at: twoDaysAgo,
      },
      {
        id: DEMO_IDS.mPress,
        workshop_id: DEMO_IDS.wsVinayaka,
        name: "Hydraulic Press #9",
        model_info: "HMT 100T",
        location_bay: "Bay 1",
        qr_id: "VNK-PRS-09",
        is_sample: true,
        created_at: twoDaysAgo,
      },
    ],
    repairs: [
      {
        id: "11111111-1111-4111-8111-444444444401",
        record_code: "FIX-1001",
        workshop_id: DEMO_IDS.wsShakti,
        machine_id: DEMO_IDS.mCnc,
        symptom: "ஸ்பிண்டில் அதிக சத்தம் மற்றும் சூடாகிறது",
        cause: "கூலன்ட் ஃபில்டர் அடைப்பால் பேரிங் சூடானது",
        fix: "மின்சாரத்தை துண்டித்து, கூலன்ட் ஃபில்டரை சுத்தம் செய்து 6205 பேரிங்கை மாற்றி கிரீஸ் போடவும்.",
        parts: ["6205 Bearing", "Coolant Filter"],
        downtime_minutes: 45,
        language: "ta-IN",
        transcript:
          "CNC Spindle Mill 1-ல அதிக சத்தம் வந்து சூடாச்சு. கூலன்ட் ஃபில்டர் அடைச்சு இருந்தது. பவர் ஆஃப் பண்ணி ஃபில்டர் கிளீன் பண்ணி, 6205 பேரிங் மாத்தி கிரீஸ் போட்டோம். 45 நிமிஷம் டவுன்டைம் ஆச்சு.",
        audio_path: null,
        audio_mime: null,
        technician_id: DEMO_IDS.uMurugan,
        technician_name: "Murugan (Tech)",
        status: "approved",
        reviewed_by: DEMO_IDS.uLakshmi,
        reviewed_at: earlier,
        review_note: "Verified on shift handover.",
        consent_given: true,
        is_sample: true,
        created_at: twoDaysAgo,
      },
      {
        id: "11111111-1111-4111-8111-444444444402",
        record_code: "FIX-1002",
        workshop_id: DEMO_IDS.wsShakti,
        machine_id: DEMO_IDS.mLathe,
        symptom: "லெத் சக் சுற்றாமல் MCB ட்ரிப் ஆகிறது",
        cause: "கியர்பாக்ஸ் ஆயில் குறைவு மற்றும் ரிலே லூஸ் கனெக்ஷன்",
        fix: "பவர் ஆஃப் செய்து MCB பேனலில் ரிலே ஸ்க்ரூவை இறுக்கி, கியர்பாக்ஸ் ஆயில் லெவலை டாப்-அப் செய்யவும்.",
        parts: ["Relay Contact", "Gearbox Oil 68"],
        downtime_minutes: 30,
        language: "ta-IN",
        transcript:
          "Heavy Lathe 2-ல சக் சுத்தல, MCB ட்ரிப் ஆயிட்டே இருந்தது. செக் பண்ணா ரிலே கனெக்ஷன் லூசா இருந்துச்சு, கியர்பாக்ஸ் ஆயிலும் கம்மி. ரிலே டைட் பண்ணி ஆயில் ஊத்தினோம்.",
        audio_path: null,
        audio_mime: null,
        technician_id: DEMO_IDS.uMurugan,
        technician_name: "Murugan (Tech)",
        status: "approved",
        reviewed_by: DEMO_IDS.uLakshmi,
        reviewed_at: earlier,
        review_note: null,
        consent_given: true,
        is_sample: true,
        created_at: earlier,
      },
      {
        id: "11111111-1111-4111-8111-444444444403",
        record_code: "FIX-1003",
        workshop_id: DEMO_IDS.wsShakti,
        machine_id: DEMO_IDS.mComp,
        symptom: "கம்பிரசர் பிரஷர் ஏறவில்லை, காற்று லீக் சத்தம்",
        cause: "இன்டேக் வால்வ் சீல் தேய்ந்துள்ளது",
        fix: "டேங்க் பிரஷரை இறக்கிவிட்டு இன்டேக் வால்வ் சீலை மாற்றவும். பெல்ட் டென்ஷன் சரிபார்க்கவும்.",
        parts: ["Intake Valve Seal"],
        downtime_minutes: 25,
        language: "ta-IN",
        transcript:
          "Air Compressor 3-ல பிரஷர் ஏறல, காத்து லீக் சத்தம். இன்டேக் வால்வ் சீல் போயிருச்சு. பிரஷர் ரிலீஸ் பண்ணி புது சீல் போட்டோம்.",
        audio_path: null,
        audio_mime: null,
        technician_id: DEMO_IDS.uMurugan,
        technician_name: "Murugan (Tech)",
        status: "pending",
        reviewed_by: null,
        reviewed_at: null,
        review_note: null,
        consent_given: true,
        is_sample: true,
        created_at: now,
      },
      // Second workshop (VNK02) record — SHK01 must NEVER see this!
      {
        id: "22222222-2222-4222-8222-444444444401",
        record_code: "FIX-2001",
        workshop_id: DEMO_IDS.wsVinayaka,
        machine_id: DEMO_IDS.mPress,
        symptom: "Hydraulic ram drops slowly under load",
        cause: "Worn piston O-ring seal in main cylinder",
        fix: "Lock ram blocks, bleed hydraulic pressure, replace 90mm piston O-ring kit and refill ISO 46 oil.",
        parts: ["90mm Piston O-ring Kit", "ISO 46 Oil"],
        downtime_minutes: 90,
        language: "en-IN",
        transcript:
          "Hydraulic press 9 ram was drifting down under load. Replaced the 90mm piston O-ring kit and topped up ISO 46 oil.",
        audio_path: null,
        audio_mime: null,
        technician_id: DEMO_IDS.uSuresh,
        technician_name: "Suresh (Owner)",
        status: "approved",
        reviewed_by: DEMO_IDS.uSuresh,
        reviewed_at: earlier,
        review_note: null,
        consent_given: true,
        is_sample: true,
        created_at: earlier,
      },
      // Sample repeat-fault + Danger Stop records for SHK01
      {
        id: "11111111-1111-4111-8111-444444444404",
        record_code: "FIX-1004",
        workshop_id: DEMO_IDS.wsShakti,
        machine_id: DEMO_IDS.mCnc,
        symptom: "ஸ்பிண்டில் அதிக சத்தம் மற்றும் சூடாகிறது",
        cause: "கூலன்ட் ஃபில்டர் மீண்டும் அடைப்பு",
        fix: "பவர் ஆஃப் செய்து கூலன்ட் ஃபில்டரை மாற்றி ஸ்பிண்டில் சில்லரை ஃப்ளஷ் செய்யவும்.",
        parts: ["Coolant Filter", "6205 Bearing"],
        downtime_minutes: 35,
        language: "ta-IN",
        transcript: "CNC #1-ல மறுபடியும் ஸ்பிண்டில் சத்தம் மற்றும் சூடு. (SAMPLE)",
        audio_path: null,
        audio_mime: null,
        technician_id: DEMO_IDS.uMurugan,
        technician_name: "Murugan (Tech)",
        status: "approved",
        reviewed_by: DEMO_IDS.uLakshmi,
        reviewed_at: earlier,
        review_note: "Repeat fault #2 (SAMPLE)",
        consent_given: true,
        is_sample: true,
        created_at: earlier,
      },
      {
        id: "11111111-1111-4111-8111-444444444405",
        record_code: "FIX-1005",
        workshop_id: DEMO_IDS.wsShakti,
        machine_id: DEMO_IDS.mCnc,
        symptom: "ஸ்பிண்டில் அதிக சத்தம் மற்றும் சூடாகிறது",
        cause: "ஸ்பிண்டில் கிரீஸ் உலர்ந்துவிட்டது",
        fix: "மின்சாரத்தை துண்டித்து, SKF LGHP 2 உயர்-வெப்ப கிரீஸ் போடவும்.",
        parts: ["SKF LGHP 2 Grease"],
        downtime_minutes: 28,
        language: "ta-IN",
        transcript: "CNC #1-ல 3-வது தடவை சத்தம் மற்றும் சூடு. (SAMPLE)",
        audio_path: null,
        audio_mime: null,
        technician_id: DEMO_IDS.uLakshmi,
        technician_name: "Lakshmi (Owner)",
        status: "approved",
        reviewed_by: DEMO_IDS.uLakshmi,
        reviewed_at: now,
        review_note: "Repeat fault #3 — triggers alert (SAMPLE)",
        consent_given: true,
        is_sample: true,
        created_at: now,
      },
      {
        id: "11111111-1111-4111-8111-444444444406",
        record_code: "FIX-1006",
        workshop_id: DEMO_IDS.wsShakti,
        machine_id: DEMO_IDS.mCnc,
        symptom: "440V Servo Drive DC bus alarm & ozone smell",
        cause: "Loose HV busbar lug inside locked drive cabinet",
        fix: "LOCKOUT/TAGOUT upstream 440V breaker, wait 10 minutes for capacitor discharge, torque lug to 18 Nm.",
        parts: ["Busbar Lug 50mm"],
        downtime_minutes: 75,
        language: "en-IN",
        transcript: "SAMPLE DANGER STOP RECORD — 440V servo panel hazard.",
        audio_path: null,
        audio_mime: null,
        technician_id: DEMO_IDS.uMurugan,
        technician_name: "Murugan (Tech)",
        status: "approved",
        reviewed_by: DEMO_IDS.uLakshmi,
        reviewed_at: now,
        review_note: "Marked DANGER STOP by owner (SAMPLE)",
        consent_given: true,
        is_sample: true,
        is_dangerous: true,
        danger_warning: "440V HIGH-VOLTAGE HAZARD — Do NOT open drive cabinet. Stop immediately and call Lead Technician.",
        danger_contact_name: "Murugan (Lead Tech)",
        danger_contact_phone: "+91-9876543210",
        trained_user_ids: [],
        created_at: now,
      },
    ],
    repair_translations: [],
    open_faults: [],
    sarvam_telemetry: [],
    beta_feedback: [],
    workshop_settings: [
      {
        workshop_id: DEMO_IDS.wsShakti,
        downtime_rate_per_hour: 1800,
        currency_symbol: "₹",
        baseline_mttr_minutes: 95,
        plan_tier: "growth",
        max_machines: 60,
        monthly_api_quota: 10000,
        updated_at: now,
      },
      {
        workshop_id: DEMO_IDS.wsVinayaka,
        downtime_rate_per_hour: 2200,
        currency_symbol: "₹",
        baseline_mttr_minutes: 110,
        plan_tier: "starter",
        max_machines: 15,
        monthly_api_quota: 2000,
        updated_at: now,
      },
    ],
    spare_parts: [
      {
        id: "11111111-1111-4111-8111-555555555501",
        workshop_id: DEMO_IDS.wsShakti,
        name: "6205 Bearing",
        normalized_name: "6205 bearing",
        sku: "SKF-6205-2RS",
        in_stock: true,
        quantity: 6,
        min_stock: 2,
        unit_cost: 340,
        notes: "Shelf A2 · Spindle spares",
        updated_at: now,
      },
      {
        id: "11111111-1111-4111-8111-555555555502",
        workshop_id: DEMO_IDS.wsShakti,
        name: "Coolant Filter",
        normalized_name: "coolant filter",
        sku: "FLT-CN-12",
        in_stock: false,
        quantity: 0,
        min_stock: 2,
        unit_cost: 650,
        notes: "Reorder placed — supplier Coimbatore",
        updated_at: now,
      },
      {
        id: "11111111-1111-4111-8111-555555555503",
        workshop_id: DEMO_IDS.wsShakti,
        name: "Relay Contact",
        normalized_name: "relay contact",
        sku: "RLY-LNT-24",
        in_stock: true,
        quantity: 4,
        min_stock: 1,
        unit_cost: 480,
        notes: "Electrical cabinet bin 3",
        updated_at: now,
      },
    ],
    training_attempts: [],
  };
}

function readLocalDb(): LocalDbShape {
  if (!fs.existsSync(LOCAL_DB_PATH)) {
    fs.mkdirSync(path.dirname(LOCAL_DB_PATH), { recursive: true });
    const seed = buildInitialSeed();
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(seed, null, 2), "utf8");
    return seed;
  }
  const raw = fs.readFileSync(LOCAL_DB_PATH, "utf8");
  return JSON.parse(raw) as LocalDbShape;
}

function writeLocalDb(db: LocalDbShape): void {
  fs.mkdirSync(path.dirname(LOCAL_DB_PATH), { recursive: true });
  fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(db, null, 2), "utf8");
}

function makeRecordCode(): string {
  const num = 3000 + crypto.randomInt(0, 6999);
  return `FIX-${num}`;
}

export function getStorageModeLabel(): "supabase" | "local-dev" {
  return env.isSupabaseConfigured() ? "supabase" : "local-dev";
}

// ---------------------------------------------------------------------------
// Workshops & Users
// ---------------------------------------------------------------------------
export async function findWorkshopByCode(
  code: string
): Promise<Workshop | null> {
  const upper = code.trim().toUpperCase();
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("workshops")
      .select("*")
      .eq("code", upper)
      .maybeSingle();
    if (error || !data) return null;
    return data as Workshop;
  }
  const db = readLocalDb();
  return db.workshops.find((w) => w.code === upper) || null;
}

export async function listUsersInWorkshop(
  workshopId: string
): Promise<UserRecord[]> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("users")
      .select("*")
      .eq("workshop_id", workshopId);
    if (error || !data) return [];
    return data as UserRecord[];
  }
  const db = readLocalDb();
  return db.users.filter((u) => u.workshop_id === workshopId);
}

// ---------------------------------------------------------------------------
// Machines (strictly workshop-scoped)
// ---------------------------------------------------------------------------
export async function listMachines(workshopId: string): Promise<Machine[]> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("machines")
      .select("*")
      .eq("workshop_id", workshopId)
      .order("name", { ascending: true });
    if (error || !data) return [];
    return data as Machine[];
  }
  const db = readLocalDb();
  return db.machines
    .filter((m) => m.workshop_id === workshopId)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getMachineById(
  workshopId: string,
  machineId: string
): Promise<Machine | null> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("machines")
      .select("*")
      .eq("workshop_id", workshopId)
      .eq("id", machineId)
      .maybeSingle();
    if (error || !data) return null;
    return data as Machine;
  }
  const db = readLocalDb();
  return (
    db.machines.find(
      (m) => m.workshop_id === workshopId && m.id === machineId
    ) || null
  );
}

export async function getMachineByQrId(
  workshopId: string,
  qrId: string
): Promise<Machine | null> {
  const upper = qrId.trim().toUpperCase();
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("machines")
      .select("*")
      .eq("workshop_id", workshopId)
      .eq("qr_id", upper)
      .maybeSingle();
    if (error || !data) return null;
    return data as Machine;
  }
  const db = readLocalDb();
  return (
    db.machines.find(
      (m) => m.workshop_id === workshopId && m.qr_id.toUpperCase() === upper
    ) || null
  );
}

export async function createMachine(params: {
  workshopId: string;
  workshopCode: string;
  name: string;
  modelInfo?: string | null;
  locationBay?: string | null;
  qrId?: string;
}): Promise<Machine> {
  const slug = params.name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "")
    .slice(0, 3) || "MCH";
  const generatedQr =
    params.qrId ||
    `${params.workshopCode.slice(0, 3)}-${slug}-${crypto.randomInt(10, 99)}`;

  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("machines")
      .insert({
        workshop_id: params.workshopId,
        name: params.name,
        model_info: params.modelInfo || null,
        location_bay: params.locationBay || null,
        qr_id: generatedQr,
        is_sample: false,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as Machine;
  }

  const db = readLocalDb();
  if (db.machines.some((m) => m.qr_id.toUpperCase() === generatedQr)) {
    throw new Error(`QR ID "${generatedQr}" already exists.`);
  }
  const created: Machine = {
    id: crypto.randomUUID(),
    workshop_id: params.workshopId,
    name: params.name,
    model_info: params.modelInfo || null,
    location_bay: params.locationBay || null,
    qr_id: generatedQr,
    is_sample: false,
    created_at: new Date().toISOString(),
  };
  db.machines.push(created);
  writeLocalDb(db);
  return created;
}

// ---------------------------------------------------------------------------
// Repairs (strictly workshop-scoped)
// ---------------------------------------------------------------------------
export async function createRepair(params: {
  workshopId: string;
  machineId: string;
  symptom: string | null;
  cause: string | null;
  fix: string | null;
  parts: string[];
  downtimeMinutes: number | null;
  language: LangCode;
  transcript: string;
  audioPath: string | null;
  audioMime: string | null;
  technicianId: string;
  technicianName: string;
  status: RepairStatus;
  consentGiven: boolean;
  noticedFirst?: string | null;
  ruledOut?: string | null;
  beginnerPitfall?: string | null;
  soundAudioPath?: string | null;
  soundAudioMime?: string | null;
  mediaItems?: RepairRecord["media_items"];
}): Promise<RepairRecord> {
  const recordCode = makeRecordCode();

  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const baseRow = {
      record_code: recordCode,
      workshop_id: params.workshopId,
      machine_id: params.machineId,
      symptom: params.symptom,
      cause: params.cause,
      fix: params.fix,
      parts: params.parts,
      downtime_minutes: params.downtimeMinutes,
      language: params.language,
      transcript: params.transcript,
      audio_path: params.audioPath,
      audio_mime: params.audioMime,
      technician_id: params.technicianId,
      technician_name: params.technicianName,
      status: params.status,
      consent_given: params.consentGiven,
      is_sample: false,
    };
    const extRow = {
      ...baseRow,
      noticed_first: params.noticedFirst ?? null,
      ruled_out: params.ruledOut ?? null,
      beginner_pitfall: params.beginnerPitfall ?? null,
      sound_audio_path: params.soundAudioPath ?? null,
      sound_audio_mime: params.soundAudioMime ?? null,
      media_items: params.mediaItems ?? [],
    };
    let { data, error } = await sb
      .from("repairs")
      .insert(extRow)
      .select("*")
      .single();
    if (error && /column .* does not exist|PGRST204/i.test(error.message + " " + (error.code || ""))) {
      ({ data, error } = await sb
        .from("repairs")
        .insert(baseRow)
        .select("*")
        .single());
    }
    if (error) throw new Error(error.message);
    return data as RepairRecord;
  }

  const db = readLocalDb();
  const machine = db.machines.find(
    (m) => m.id === params.machineId && m.workshop_id === params.workshopId
  );
  if (!machine) throw new Error("Machine not found in this workshop.");

  const created: RepairRecord = {
    id: crypto.randomUUID(),
    record_code: recordCode,
    workshop_id: params.workshopId,
    machine_id: params.machineId,
    machine_name: machine.name,
    symptom: params.symptom,
    cause: params.cause,
    fix: params.fix,
    parts: params.parts,
    downtime_minutes: params.downtimeMinutes,
    language: params.language,
    transcript: params.transcript,
    audio_path: params.audioPath,
    audio_mime: params.audioMime,
    technician_id: params.technicianId,
    technician_name: params.technicianName,
    status: params.status,
    reviewed_by: null,
    reviewed_at: null,
    review_note: null,
    consent_given: params.consentGiven,
    is_sample: false,
    created_at: new Date().toISOString(),
    noticed_first: params.noticedFirst ?? null,
    ruled_out: params.ruledOut ?? null,
    beginner_pitfall: params.beginnerPitfall ?? null,
    sound_audio_path: params.soundAudioPath ?? null,
    sound_audio_mime: params.soundAudioMime ?? null,
    media_items: params.mediaItems ?? [],
  };
  db.repairs.unshift(created);
  writeLocalDb(db);
  return created;
}

export async function listRepairs(params: {
  workshopId: string;
  machineId?: string;
  status?: RepairStatus;
}): Promise<RepairRecord[]> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    let q = sb
      .from("repairs")
      .select("*, machines(name)")
      .eq("workshop_id", params.workshopId)
      .order("created_at", { ascending: false });
    if (params.machineId) q = q.eq("machine_id", params.machineId);
    if (params.status) q = q.eq("status", params.status);
    const { data, error } = await q;
    if (error || !data) return [];
    return data.map((row) => {
      const { machines, ...rest } = row as RepairRecord & {
        machines?: { name?: string } | null;
      };
      return { ...rest, machine_name: machines?.name || rest.machine_name };
    });
  }

  const db = readLocalDb();
  const machineNames = new Map(
    db.machines
      .filter((m) => m.workshop_id === params.workshopId)
      .map((m) => [m.id, m.name])
  );
  return db.repairs
    .filter((r) => {
      if (r.workshop_id !== params.workshopId) return false;
      if (params.machineId && r.machine_id !== params.machineId) return false;
      if (params.status && r.status !== params.status) return false;
      return true;
    })
    .map((r) => ({ ...r, machine_name: machineNames.get(r.machine_id) }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function getRepairById(
  workshopId: string,
  repairId: string
): Promise<RepairRecord | null> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("repairs")
      .select("*, machines(name)")
      .eq("workshop_id", workshopId)
      .eq("id", repairId)
      .maybeSingle();
    if (error || !data) return null;
    const { machines, ...rest } = data as RepairRecord & {
      machines?: { name?: string } | null;
    };
    return { ...rest, machine_name: machines?.name || rest.machine_name };
  }
  const db = readLocalDb();
  const found = db.repairs.find(
    (r) => r.workshop_id === workshopId && r.id === repairId
  );
  if (!found) return null;
  const machine = db.machines.find((m) => m.id === found.machine_id);
  return { ...found, machine_name: machine?.name };
}

export async function updateRepairStatus(params: {
  workshopId: string;
  repairId: string;
  status: "approved" | "rejected";
  reviewerId: string;
  reviewNote?: string | null;
}): Promise<RepairRecord | null> {
  const now = new Date().toISOString();
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("repairs")
      .update({
        status: params.status,
        reviewed_by: params.reviewerId,
        reviewed_at: now,
        review_note: params.reviewNote || null,
      })
      .eq("workshop_id", params.workshopId)
      .eq("id", params.repairId)
      .select("*")
      .maybeSingle();
    if (error || !data) return null;
    return data as RepairRecord;
  }

  const db = readLocalDb();
  const idx = db.repairs.findIndex(
    (r) => r.workshop_id === params.workshopId && r.id === params.repairId
  );
  if (idx === -1) return null;
  db.repairs[idx] = {
    ...db.repairs[idx],
    status: params.status,
    reviewed_by: params.reviewerId,
    reviewed_at: now,
    review_note: params.reviewNote || null,
  };
  writeLocalDb(db);
  return db.repairs[idx];
}

// ---------------------------------------------------------------------------
// Cached Translations & Bulbul TTS Audio
// ---------------------------------------------------------------------------
export async function getCachedTranslation(
  workshopId: string,
  repairId: string,
  targetLang: LangCode
): Promise<RepairTranslation | null> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("repair_translations")
      .select("*")
      .eq("workshop_id", workshopId)
      .eq("repair_id", repairId)
      .eq("target_lang", targetLang)
      .maybeSingle();
    if (error || !data) return null;
    return data as RepairTranslation;
  }
  const db = readLocalDb();
  return (
    db.repair_translations.find(
      (t) =>
        t.workshop_id === workshopId &&
        t.repair_id === repairId &&
        t.target_lang === targetLang
    ) || null
  );
}

export async function upsertCachedTranslation(params: {
  workshopId: string;
  repairId: string;
  targetLang: LangCode;
  symptomTx: string | null;
  causeTx: string | null;
  fixTx: string | null;
  partsTx: string | null;
  safetyTx: string;
  ttsAudioPath: string | null;
  ttsAudioMime: string | null;
  noticedFirstTx?: string | null;
  ruledOutTx?: string | null;
  beginnerPitfallTx?: string | null;
}): Promise<RepairTranslation> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const baseRow = {
      workshop_id: params.workshopId,
      repair_id: params.repairId,
      target_lang: params.targetLang,
      symptom_tx: params.symptomTx,
      cause_tx: params.causeTx,
      fix_tx: params.fixTx,
      parts_tx: params.partsTx,
      safety_tx: params.safetyTx,
      tts_audio_path: params.ttsAudioPath,
      tts_audio_mime: params.ttsAudioMime,
    };
    const extRow = {
      ...baseRow,
      noticed_first_tx: params.noticedFirstTx ?? null,
      ruled_out_tx: params.ruledOutTx ?? null,
      beginner_pitfall_tx: params.beginnerPitfallTx ?? null,
    };
    let { data, error } = await sb
      .from("repair_translations")
      .upsert(extRow, { onConflict: "repair_id,target_lang" })
      .select("*")
      .single();
    if (error && /column .* does not exist|PGRST204/i.test(error.message + " " + (error.code || ""))) {
      ({ data, error } = await sb
        .from("repair_translations")
        .upsert(baseRow, { onConflict: "repair_id,target_lang" })
        .select("*")
        .single());
    }
    if (error) throw new Error(error.message);
    return data as RepairTranslation;
  }

  const db = readLocalDb();
  const existingIdx = db.repair_translations.findIndex(
    (t) =>
      t.workshop_id === params.workshopId &&
      t.repair_id === params.repairId &&
      t.target_lang === params.targetLang
  );
  const record: RepairTranslation = {
    id:
      existingIdx >= 0
        ? db.repair_translations[existingIdx].id
        : crypto.randomUUID(),
    repair_id: params.repairId,
    workshop_id: params.workshopId,
    target_lang: params.targetLang,
    symptom_tx: params.symptomTx,
    cause_tx: params.causeTx,
    fix_tx: params.fixTx,
    parts_tx: params.partsTx,
    safety_tx: params.safetyTx,
    tts_audio_path: params.ttsAudioPath,
    tts_audio_mime: params.ttsAudioMime,
    created_at: new Date().toISOString(),
    noticed_first_tx: params.noticedFirstTx ?? null,
    ruled_out_tx: params.ruledOutTx ?? null,
    beginner_pitfall_tx: params.beginnerPitfallTx ?? null,
  };
  if (existingIdx >= 0) db.repair_translations[existingIdx] = record;
  else db.repair_translations.push(record);
  writeLocalDb(db);
  return record;
}

export async function getTranslationById(
  workshopId: string,
  translationId: string
): Promise<RepairTranslation | null> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("repair_translations")
      .select("*")
      .eq("workshop_id", workshopId)
      .eq("id", translationId)
      .maybeSingle();
    if (error || !data) return null;
    return data as RepairTranslation;
  }
  const db = readLocalDb();
  return (
    db.repair_translations.find(
      (t) => t.workshop_id === workshopId && t.id === translationId
    ) || null
  );
}

// ---------------------------------------------------------------------------
// Open Faults (closed-loop escalation when no approved fix matches)
// ---------------------------------------------------------------------------
export async function createOpenFault(params: {
  workshopId: string;
  machineId: string;
  reportedBy: string;
  reporterName: string;
  language: LangCode;
  queryText: string;
}): Promise<OpenFault> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("open_faults")
      .insert({
        workshop_id: params.workshopId,
        machine_id: params.machineId,
        reported_by: params.reportedBy,
        reporter_name: params.reporterName,
        language: params.language,
        query_text: params.queryText,
        status: "open",
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as OpenFault;
  }
  const db = readLocalDb();
  const machine = db.machines.find(
    (m) => m.id === params.machineId && m.workshop_id === params.workshopId
  );
  if (!machine) throw new Error("Machine not found.");
  const created: OpenFault = {
    id: crypto.randomUUID(),
    workshop_id: params.workshopId,
    machine_id: params.machineId,
    machine_name: machine.name,
    reported_by: params.reportedBy,
    reporter_name: params.reporterName,
    language: params.language,
    query_text: params.queryText,
    status: "open",
    resolved_repair_id: null,
    created_at: new Date().toISOString(),
  };
  db.open_faults.unshift(created);
  writeLocalDb(db);
  return created;
}

export async function listOpenFaults(workshopId: string): Promise<OpenFault[]> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("open_faults")
      .select("*, machines(name)")
      .eq("workshop_id", workshopId)
      .order("created_at", { ascending: false });
    if (error || !data) return [];
    return data.map((row) => {
      const { machines, ...rest } = row as OpenFault & {
        machines?: { name?: string } | null;
      };
      return { ...rest, machine_name: machines?.name || rest.machine_name };
    });
  }
  const db = readLocalDb();
  const machineNames = new Map(
    db.machines
      .filter((m) => m.workshop_id === workshopId)
      .map((m) => [m.id, m.name])
  );
  return db.open_faults
    .filter((f) => f.workshop_id === workshopId)
    .map((f) => ({ ...f, machine_name: machineNames.get(f.machine_id) }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function resolveOpenFault(params: {
  workshopId: string;
  faultId: string;
  repairId: string;
}): Promise<void> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    await sb
      .from("open_faults")
      .update({ status: "resolved", resolved_repair_id: params.repairId })
      .eq("workshop_id", params.workshopId)
      .eq("id", params.faultId);
    return;
  }
  const db = readLocalDb();
  const idx = db.open_faults.findIndex(
    (f) => f.workshop_id === params.workshopId && f.id === params.faultId
  );
  if (idx >= 0) {
    db.open_faults[idx] = {
      ...db.open_faults[idx],
      status: "resolved",
      resolved_repair_id: params.repairId,
    };
    writeLocalDb(db);
  }
}

// ---------------------------------------------------------------------------
// Sarvam Beta Telemetry (privacy-safe API metrics — NO audio or transcripts)
// ---------------------------------------------------------------------------
export async function recordTelemetry(params: {
  workshopId: string;
  capability: TelemetryCapability;
  endpoint: string;
  model: string;
  requestId?: string | null;
  httpStatus?: number | null;
  latencyMs: number;
  ok: boolean;
  fallbackUsed?: boolean;
  errorCode?: string | null;
  languagePair?: string | null;
  meta?: Record<string, string | number | boolean | null>;
}): Promise<void> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    await sb.from("sarvam_telemetry").insert({
      workshop_id: params.workshopId,
      capability: params.capability,
      endpoint: params.endpoint,
      model: params.model,
      request_id: params.requestId || null,
      http_status: params.httpStatus ?? null,
      latency_ms: Math.max(0, Math.round(params.latencyMs)),
      ok: params.ok,
      fallback_used: Boolean(params.fallbackUsed),
      error_code: params.errorCode || null,
      language_pair: params.languagePair || null,
      meta: params.meta || {},
    });
    return;
  }

  const db = readLocalDb();
  if (!db.sarvam_telemetry) db.sarvam_telemetry = [];
  db.sarvam_telemetry.unshift({
    id: crypto.randomUUID(),
    workshop_id: params.workshopId,
    capability: params.capability,
    endpoint: params.endpoint,
    model: params.model,
    request_id: params.requestId || null,
    http_status: params.httpStatus ?? null,
    latency_ms: Math.max(0, Math.round(params.latencyMs)),
    ok: params.ok,
    fallback_used: Boolean(params.fallbackUsed),
    error_code: params.errorCode || null,
    language_pair: params.languagePair || null,
    meta: params.meta || {},
    created_at: new Date().toISOString(),
  });
  // Keep local JSON store compact (latest 300 entries)
  if (db.sarvam_telemetry.length > 300) {
    db.sarvam_telemetry = db.sarvam_telemetry.slice(0, 300);
  }
  writeLocalDb(db);
}

export async function listTelemetry(
  workshopId: string,
  limit = 100
): Promise<SarvamTelemetryEntry[]> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("sarvam_telemetry")
      .select("*")
      .eq("workshop_id", workshopId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error || !data) return [];
    return data as SarvamTelemetryEntry[];
  }
  const db = readLocalDb();
  return (db.sarvam_telemetry || [])
    .filter((t) => t.workshop_id === workshopId)
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// Beta Tester Quality Feedback (human ratings tied to Sarvam request_ids)
// ---------------------------------------------------------------------------
export async function createBetaFeedback(params: {
  workshopId: string;
  userId: string;
  userName: string;
  capability: FeedbackCapability;
  rating: 1 | -1;
  tag?: string | null;
  comment?: string | null;
  model?: string | null;
  requestId?: string | null;
  repairCode?: string | null;
}): Promise<BetaFeedbackEntry> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("beta_feedback")
      .insert({
        workshop_id: params.workshopId,
        user_id: params.userId,
        user_name: params.userName,
        capability: params.capability,
        rating: params.rating,
        tag: params.tag || null,
        comment: params.comment || null,
        model: params.model || null,
        request_id: params.requestId || null,
        repair_code: params.repairCode || null,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as BetaFeedbackEntry;
  }

  const db = readLocalDb();
  if (!db.beta_feedback) db.beta_feedback = [];
  const entry: BetaFeedbackEntry = {
    id: crypto.randomUUID(),
    workshop_id: params.workshopId,
    user_id: params.userId,
    user_name: params.userName,
    capability: params.capability,
    rating: params.rating,
    tag: params.tag || null,
    comment: params.comment || null,
    model: params.model || null,
    request_id: params.requestId || null,
    repair_code: params.repairCode || null,
    created_at: new Date().toISOString(),
  };
  db.beta_feedback.unshift(entry);
  writeLocalDb(db);
  return entry;
}

export async function listBetaFeedback(
  workshopId: string,
  limit = 100
): Promise<BetaFeedbackEntry[]> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("beta_feedback")
      .select("*")
      .eq("workshop_id", workshopId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error || !data) return [];
    return data as BetaFeedbackEntry[];
  }
  const db = readLocalDb();
  return (db.beta_feedback || [])
    .filter((f) => f.workshop_id === workshopId)
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// Workshop Settings (Downtime Hourly Rate)
// Gracefully falls back to local JSON if migration-v2.sql isn't run yet.
// ---------------------------------------------------------------------------
export async function getWorkshopSettings(
  workshopId: string
): Promise<WorkshopSettings> {
  const fallbackDefault: WorkshopSettings = {
    workshop_id: workshopId,
    downtime_rate_per_hour: 1500,
    currency_symbol: "₹",
    updated_at: new Date().toISOString(),
  };

  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("workshop_settings")
      .select("*")
      .eq("workshop_id", workshopId)
      .maybeSingle();
    if (!error && data) return data as WorkshopSettings;
    if (!error && !data) return fallbackDefault;
  }

  const db = readLocalDb();
  return (
    (db.workshop_settings || []).find((s) => s.workshop_id === workshopId) ||
    fallbackDefault
  );
}

export async function upsertWorkshopSettings(params: {
  workshopId: string;
  downtimeRatePerHour: number;
  currencySymbol: string;
  updatedBy: string;
}): Promise<WorkshopSettings> {
  const now = new Date().toISOString();
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("workshop_settings")
      .upsert(
        {
          workshop_id: params.workshopId,
          downtime_rate_per_hour: params.downtimeRatePerHour,
          currency_symbol: params.currencySymbol,
          updated_by: params.updatedBy,
          updated_at: now,
        },
        { onConflict: "workshop_id" }
      )
      .select("*")
      .single();
    if (!error && data) return data as WorkshopSettings;
  }

  const db = readLocalDb();
  if (!db.workshop_settings) db.workshop_settings = [];
  const next: WorkshopSettings = {
    workshop_id: params.workshopId,
    downtime_rate_per_hour: params.downtimeRatePerHour,
    currency_symbol: params.currencySymbol,
    updated_at: now,
  };
  const idx = db.workshop_settings.findIndex(
    (s) => s.workshop_id === params.workshopId
  );
  if (idx >= 0) db.workshop_settings[idx] = next;
  else db.workshop_settings.push(next);
  writeLocalDb(db);
  return next;
}

// ---------------------------------------------------------------------------
// Spare Parts Inventory (strictly workshop-scoped)
// ---------------------------------------------------------------------------
export async function listSpareParts(
  workshopId: string
): Promise<SparePartRecord[]> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("spare_parts")
      .select("*")
      .eq("workshop_id", workshopId)
      .order("name", { ascending: true });
    if (!error && data) return data as SparePartRecord[];
  }
  const db = readLocalDb();
  return (db.spare_parts || []).filter((p) => p.workshop_id === workshopId);
}

export async function upsertSparePart(params: {
  workshopId: string;
  name: string;
  sku?: string | null;
  inStock: boolean;
  quantity: number;
  minStock: number;
  unitCost?: number | null;
  notes?: string | null;
}): Promise<SparePartRecord> {
  const norm = params.name.trim().toLowerCase().replace(/\s+/g, " ");
  const now = new Date().toISOString();

  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("spare_parts")
      .upsert(
        {
          workshop_id: params.workshopId,
          name: params.name.trim(),
          normalized_name: norm,
          sku: params.sku || null,
          in_stock: params.inStock,
          quantity: params.quantity,
          min_stock: params.minStock,
          unit_cost: params.unitCost ?? null,
          notes: params.notes || null,
          updated_at: now,
        },
        { onConflict: "workshop_id,normalized_name" }
      )
      .select("*")
      .single();
    if (!error && data) return data as SparePartRecord;
  }

  const db = readLocalDb();
  if (!db.spare_parts) db.spare_parts = [];
  const idx = db.spare_parts.findIndex(
    (p) => p.workshop_id === params.workshopId && p.normalized_name === norm
  );
  const record: SparePartRecord = {
    id: idx >= 0 ? db.spare_parts[idx].id : crypto.randomUUID(),
    workshop_id: params.workshopId,
    name: params.name.trim(),
    normalized_name: norm,
    sku: params.sku || null,
    in_stock: params.inStock,
    quantity: params.quantity,
    min_stock: params.minStock,
    unit_cost: params.unitCost ?? null,
    notes: params.notes || null,
    updated_at: now,
  };
  if (idx >= 0) db.spare_parts[idx] = record;
  else db.spare_parts.push(record);
  writeLocalDb(db);
  return record;
}

// ---------------------------------------------------------------------------
// Training Mode Attempts (strictly workshop-scoped)
// ---------------------------------------------------------------------------
export async function createTrainingAttempt(params: {
  workshopId: string;
  userId: string;
  userName: string;
  repairId: string;
  recordCode: string;
  language: string;
  workerAnswer: string;
  score: number;
  safetyMentioned: boolean;
  matchedPoints: string[];
  missedPoints: string[];
  coachFeedback: string;
}): Promise<TrainingAttempt> {
  const now = new Date().toISOString();
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("training_attempts")
      .insert({
        workshop_id: params.workshopId,
        user_id: params.userId,
        user_name: params.userName,
        repair_id: params.repairId,
        record_code: params.recordCode,
        language: params.language,
        worker_answer: params.workerAnswer,
        score: params.score,
        safety_mentioned: params.safetyMentioned,
        matched_points: params.matchedPoints,
        missed_points: params.missedPoints,
        coach_feedback: params.coachFeedback,
      })
      .select("*")
      .single();
    if (!error && data) return data as TrainingAttempt;
  }

  const db = readLocalDb();
  if (!db.training_attempts) db.training_attempts = [];
  const entry: TrainingAttempt = {
    id: crypto.randomUUID(),
    workshop_id: params.workshopId,
    user_id: params.userId,
    user_name: params.userName,
    repair_id: params.repairId,
    record_code: params.recordCode,
    language: params.language,
    worker_answer: params.workerAnswer,
    score: params.score,
    safety_mentioned: params.safetyMentioned,
    matched_points: params.matchedPoints,
    missed_points: params.missedPoints,
    coach_feedback: params.coachFeedback,
    created_at: now,
  };
  db.training_attempts.unshift(entry);
  writeLocalDb(db);
  return entry;
}

export async function listTrainingAttempts(
  workshopId: string,
  limit = 30
): Promise<TrainingAttempt[]> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("training_attempts")
      .select("*")
      .eq("workshop_id", workshopId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (!error && data) return data as TrainingAttempt[];
  }
  const db = readLocalDb();
  return (db.training_attempts || [])
    .filter((t) => t.workshop_id === workshopId)
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// Feature 2: Match Rejections ("Not this one" — owner approves before matching)
// ---------------------------------------------------------------------------
export async function createMatchRejection(params: {
  workshopId: string;
  machineId: string;
  repairId: string;
  recordCode: string;
  queryText: string;
  reason: string;
  reportedBy: string;
  reporterName: string;
}): Promise<MatchRejection> {
  const now = new Date().toISOString();
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("match_rejections")
      .insert({
        workshop_id: params.workshopId,
        machine_id: params.machineId,
        repair_id: params.repairId,
        record_code: params.recordCode,
        query_text: params.queryText,
        reason: params.reason,
        reported_by: params.reportedBy,
        reporter_name: params.reporterName,
        status: "pending",
      })
      .select("*")
      .single();
    if (!error && data) return data as MatchRejection;
    if (error && /does not exist|PGRST205/i.test(error.message + " " + (error.code || ""))) {
      throw new Error(
        "Match rejection table is not set up yet. Please run supabase/migration-v3.sql in Supabase SQL Editor."
      );
    }
    throw new Error(error?.message || "Failed to save rejection note.");
  }

  const db = readLocalDb();
  if (!db.match_rejections) db.match_rejections = [];
  const entry: MatchRejection = {
    id: crypto.randomUUID(),
    workshop_id: params.workshopId,
    machine_id: params.machineId,
    repair_id: params.repairId,
    record_code: params.recordCode,
    query_text: params.queryText,
    reason: params.reason,
    reported_by: params.reportedBy,
    reporter_name: params.reporterName,
    status: "pending",
    reviewed_by: null,
    reviewed_at: null,
    created_at: now,
  };
  db.match_rejections.unshift(entry);
  writeLocalDb(db);
  return entry;
}

export async function listMatchRejections(params: {
  workshopId: string;
  machineId?: string;
  status?: "pending" | "approved" | "dismissed";
}): Promise<MatchRejection[]> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    let q = sb
      .from("match_rejections")
      .select("*")
      .eq("workshop_id", params.workshopId)
      .order("created_at", { ascending: false });
    if (params.machineId) q = q.eq("machine_id", params.machineId);
    if (params.status) q = q.eq("status", params.status);
    const { data, error } = await q;
    if (!error && data) return data as MatchRejection[];
    // On Vercel/serverless read-only filesystems, never fall through to local-db.json.
    if (error && /does not exist|PGRST205/i.test(error.message + " " + (error.code || ""))) {
      return [];
    }
    return [];
  }
  const db = readLocalDb();
  return (db.match_rejections || []).filter((r) => {
    if (r.workshop_id !== params.workshopId) return false;
    if (params.machineId && r.machine_id !== params.machineId) return false;
    if (params.status && r.status !== params.status) return false;
    return true;
  });
}

export async function reviewMatchRejection(params: {
  workshopId: string;
  rejectionId: string;
  status: "approved" | "dismissed";
  reviewerId: string;
}): Promise<MatchRejection | null> {
  const now = new Date().toISOString();
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("match_rejections")
      .update({
        status: params.status,
        reviewed_by: params.reviewerId,
        reviewed_at: now,
      })
      .eq("workshop_id", params.workshopId)
      .eq("id", params.rejectionId)
      .select("*")
      .maybeSingle();
    if (!error && data) return data as MatchRejection;
    if (error && /does not exist|PGRST205/i.test(error.message + " " + (error.code || ""))) {
      throw new Error(
        "Match rejection table is not set up yet. Please run supabase/migration-v3.sql in Supabase SQL Editor."
      );
    }
    if (error) throw new Error(error.message);
    return null;
  }
  const db = readLocalDb();
  const hit = (db.match_rejections || []).find(
    (r) => r.workshop_id === params.workshopId && r.id === params.rejectionId
  );
  if (!hit) return null;
  hit.status = params.status;
  hit.reviewed_by = params.reviewerId;
  hit.reviewed_at = now;
  writeLocalDb(db);
  return hit;
}

// ---------------------------------------------------------------------------
// Feature 5: Fading Knowledge Alert (machine/part changes flag older fixes)
// ---------------------------------------------------------------------------
export async function createMachineChangeAndFlagRepairs(params: {
  workshopId: string;
  machineId: string;
  changeType: "part" | "machine";
  summary: string;
  createdBy: string;
  creatorName: string;
}): Promise<{ change: MachineChange; flaggedCount: number }> {
  const now = new Date().toISOString();
  const reason = `${params.changeType === "part" ? "Part" : "Machine"} change: ${params.summary}`;

  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data: flagged, error: flagErr } = await sb
      .from("repairs")
      .update({ needs_review: true, review_reason: reason })
      .eq("workshop_id", params.workshopId)
      .eq("machine_id", params.machineId)
      .eq("status", "approved")
      .select("id");

    const flaggedCount = !flagErr && flagged ? flagged.length : 0;

    const { data, error } = await sb
      .from("machine_changes")
      .insert({
        workshop_id: params.workshopId,
        machine_id: params.machineId,
        change_type: params.changeType,
        summary: params.summary,
        created_by: params.createdBy,
        creator_name: params.creatorName,
        flagged_count: flaggedCount,
      })
      .select("*")
      .single();
    if (!error && data) {
      return { change: data as MachineChange, flaggedCount };
    }
    if (error && /does not exist|PGRST205/i.test(error.message + " " + (error.code || ""))) {
      throw new Error(
        "Machine changes table is not set up yet. Please run supabase/migration-v3.sql in Supabase SQL Editor."
      );
    }
    throw new Error(error?.message || "Failed to log machine change.");
  }

  const db = readLocalDb();
  if (!db.machine_changes) db.machine_changes = [];
  const machine = db.machines.find(
    (m) => m.id === params.machineId && m.workshop_id === params.workshopId
  );
  let flaggedCount = 0;
  for (const r of db.repairs) {
    if (
      r.workshop_id === params.workshopId &&
      r.machine_id === params.machineId &&
      r.status === "approved"
    ) {
      r.needs_review = true;
      r.review_reason = reason;
      flaggedCount += 1;
    }
  }
  const entry: MachineChange = {
    id: crypto.randomUUID(),
    workshop_id: params.workshopId,
    machine_id: params.machineId,
    machine_name: machine?.name,
    change_type: params.changeType,
    summary: params.summary,
    created_by: params.createdBy,
    creator_name: params.creatorName,
    flagged_count: flaggedCount,
    created_at: now,
  };
  db.machine_changes.unshift(entry);
  writeLocalDb(db);
  return { change: entry, flaggedCount };
}

export async function listMachineChanges(
  workshopId: string
): Promise<MachineChange[]> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("machine_changes")
      .select("*")
      .eq("workshop_id", workshopId)
      .order("created_at", { ascending: false });
    if (!error && data) {
      const machines = await listMachines(workshopId);
      const nameById = new Map(machines.map((m) => [m.id, m.name]));
      return (data as MachineChange[]).map((c) => ({
        ...c,
        machine_name: nameById.get(c.machine_id) || "Machine",
      }));
    }
    // On Vercel/serverless read-only filesystems, never fall through to local-db.json.
    return [];
  }
  const db = readLocalDb();
  const nameById = new Map(
    db.machines
      .filter((m) => m.workshop_id === workshopId)
      .map((m) => [m.id, m.name])
  );
  return (db.machine_changes || [])
    .filter((c) => c.workshop_id === workshopId)
    .map((c) => ({
      ...c,
      machine_name: c.machine_name || nameById.get(c.machine_id) || "Machine",
    }));
}

export async function clearRepairNeedsReview(params: {
  workshopId: string;
  repairId: string;
}): Promise<RepairRecord | null> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("repairs")
      .update({ needs_review: false, review_reason: null })
      .eq("workshop_id", params.workshopId)
      .eq("id", params.repairId)
      .select("*")
      .maybeSingle();
    if (!error && data) return data as RepairRecord;
    if (error && /column .* does not exist|PGRST204/i.test(error.message + " " + (error.code || ""))) {
      throw new Error(
        "Review columns are not set up yet. Please run supabase/migration-v3.sql in Supabase SQL Editor."
      );
    }
    if (error) throw new Error(error.message);
    return null;
  }
  const db = readLocalDb();
  const hit = db.repairs.find(
    (r) => r.workshop_id === params.workshopId && r.id === params.repairId
  );
  if (!hit) return null;
  hit.needs_review = false;
  hit.review_reason = null;
  writeLocalDb(db);
  return hit;
}

// ---------------------------------------------------------------------------
// Feature 6: Danger Stop (fail CLOSED — never silently drop safety columns)
// ---------------------------------------------------------------------------
export async function updateRepairDangerSettings(params: {
  workshopId: string;
  repairId: string;
  isDangerous: boolean;
  dangerWarning: string | null;
  dangerContactName: string | null;
  dangerContactPhone: string | null;
  trainedUserIds: string[];
}): Promise<RepairRecord | null> {
  if (env.isSupabaseConfigured()) {
    const sb = getSupabase();
    const { data, error } = await sb
      .from("repairs")
      .update({
        is_dangerous: params.isDangerous,
        danger_warning: params.dangerWarning,
        danger_contact_name: params.dangerContactName,
        danger_contact_phone: params.dangerContactPhone,
        trained_user_ids: params.trainedUserIds,
      })
      .eq("workshop_id", params.workshopId)
      .eq("id", params.repairId)
      .select("*")
      .maybeSingle();
    if (error) {
      if (/column .* does not exist|PGRST204/i.test(error.message + " " + (error.code || ""))) {
        throw new Error(
          "Danger stop database columns are not applied yet. Please run supabase/migration-v3.sql in Supabase SQL Editor first."
        );
      }
      throw new Error(error.message);
    }
    return (data as RepairRecord) || null;
  }

  const db = readLocalDb();
  const hit = db.repairs.find(
    (r) => r.workshop_id === params.workshopId && r.id === params.repairId
  );
  if (!hit) return null;
  hit.is_dangerous = params.isDangerous;
  hit.danger_warning = params.dangerWarning;
  hit.danger_contact_name = params.dangerContactName;
  hit.danger_contact_phone = params.dangerContactPhone;
  hit.trained_user_ids = params.trainedUserIds;
  writeLocalDb(db);
  return hit;
}

export type { UserRole };
