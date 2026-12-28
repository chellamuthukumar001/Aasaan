import crypto from "crypto";
import fs from "fs";
import path from "path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";
import { currentMonthKey } from "./billing";
import type {
  AuditLogEntry,
  BillingRecord,
  PlantGroup,
  PlantLink,
  PmSchedule,
  RepairMediaItem,
  RepairRecord,
  RepairVersionRecord,
  SessionUser,
  TrainingCert,
  UserRecord,
  WebhookDelivery,
  Workshop,
  WorkshopSettings,
} from "./types";

const LOCAL_DB_PATH = path.join(process.cwd(), "data", "local-db.json");

function getSb(): SupabaseClient {
  return createClient(env.supabaseUrl(), env.supabaseServiceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function isMissingRelationOrCol(err: { message?: string; code?: string } | null): boolean {
  if (!err) return false;
  return /does not exist|PGRST204|PGRST205/i.test(`${err.message || ""} ${err.code || ""}`);
}

interface V4LocalShape {
  workshops?: Workshop[];
  users?: UserRecord[];
  repairs?: RepairRecord[];
  workshop_settings?: WorkshopSettings[];
  audit_logs?: AuditLogEntry[];
  repair_versions?: RepairVersionRecord[];
  pm_schedules?: PmSchedule[];
  training_certs?: TrainingCert[];
  webhook_deliveries?: WebhookDelivery[];
  billing_records?: BillingRecord[];
  api_usage_monthly?: Array<{ workshop_id: string; month_key: string; calls_count: number; updated_at: string }>;
  plant_groups?: PlantGroup[];
  workshop_plant_links?: PlantLink[];
  open_faults?: Array<Record<string, unknown>>;
}

function readLocal(): V4LocalShape {
  if (!fs.existsSync(LOCAL_DB_PATH)) return {};
  return JSON.parse(fs.readFileSync(LOCAL_DB_PATH, "utf8")) as V4LocalShape;
}

function writeLocal(db: V4LocalShape): void {
  fs.mkdirSync(path.dirname(LOCAL_DB_PATH), { recursive: true });
  fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(db, null, 2), "utf8");
}

const MIGRATION_V4_HINT =
  "Feature table/column not set up yet. Please run supabase/migration-v4.sql in Supabase SQL Editor.";

// ---------------------------------------------------------------------------
// #4 Audit Logs
// ---------------------------------------------------------------------------
export async function appendAuditLog(params: {
  workshopId: string;
  actor: Pick<SessionUser, "userId" | "name" | "role"> | { userId: string | null; name: string; role: string };
  action: string;
  targetType: string;
  targetId?: string | null;
  details?: Record<string, unknown>;
}): Promise<void> {
  try {
    if (env.isSupabaseConfigured()) {
      const { error } = await getSb().from("audit_logs").insert({
        workshop_id: params.workshopId,
        actor_id: params.actor.userId,
        actor_name: params.actor.name,
        actor_role: params.actor.role,
        action: params.action,
        target_type: params.targetType,
        target_id: params.targetId || null,
        details: params.details || {},
      });
      if (!error || isMissingRelationOrCol(error)) return;
      return;
    }
    const db = readLocal();
    if (!db.audit_logs) db.audit_logs = [];
    db.audit_logs.unshift({
      id: crypto.randomUUID(),
      workshop_id: params.workshopId,
      actor_id: params.actor.userId,
      actor_name: params.actor.name,
      actor_role: params.actor.role,
      action: params.action,
      target_type: params.targetType,
      target_id: params.targetId || null,
      details: params.details || {},
      created_at: new Date().toISOString(),
    });
    if (db.audit_logs.length > 500) db.audit_logs = db.audit_logs.slice(0, 500);
    writeLocal(db);
  } catch {
    // Non-blocking audit logging
  }
}

export async function listAuditLogs(workshopId: string, limit = 100): Promise<AuditLogEntry[]> {
  if (env.isSupabaseConfigured()) {
    const { data, error } = await getSb()
      .from("audit_logs")
      .select("*")
      .eq("workshop_id", workshopId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error || !data) return [];
    return data as AuditLogEntry[];
  }
  const db = readLocal();
  return (db.audit_logs || []).filter((l) => l.workshop_id === workshopId).slice(0, limit);
}

// ---------------------------------------------------------------------------
// #1 Repair Media Attachment
// ---------------------------------------------------------------------------
export async function appendRepairMedia(params: {
  workshopId: string;
  repairId: string;
  items: RepairMediaItem[];
}): Promise<RepairRecord | null> {
  if (env.isSupabaseConfigured()) {
    const sb = getSb();
    const { data: existing } = await sb
      .from("repairs")
      .select("media_items")
      .eq("workshop_id", params.workshopId)
      .eq("id", params.repairId)
      .maybeSingle();
    const merged = [...(Array.isArray(existing?.media_items) ? existing.media_items : []), ...params.items].slice(0, 6);
    const { data, error } = await sb
      .from("repairs")
      .update({ media_items: merged, updated_at: new Date().toISOString() })
      .eq("workshop_id", params.workshopId)
      .eq("id", params.repairId)
      .select("*")
      .maybeSingle();
    if (error) {
      if (isMissingRelationOrCol(error)) throw new Error(MIGRATION_V4_HINT);
      throw new Error(error.message);
    }
    return (data as RepairRecord) || null;
  }
  const db = readLocal();
  const hit = (db.repairs || []).find(
    (r) => r.workshop_id === params.workshopId && r.id === params.repairId
  );
  if (!hit) return null;
  hit.media_items = [...(hit.media_items || []), ...params.items].slice(0, 6);
  hit.updated_at = new Date().toISOString();
  writeLocal(db);
  return hit;
}

// ---------------------------------------------------------------------------
// #12 Repair Edit & Version History
// ---------------------------------------------------------------------------
export async function editRepairWithVersion(params: {
  workshopId: string;
  repairId: string;
  actor: SessionUser;
  patch: {
    symptom?: string | null;
    cause?: string | null;
    fix?: string | null;
    parts?: string[];
    downtime_minutes?: number | null;
    noticed_first?: string | null;
    ruled_out?: string | null;
    beginner_pitfall?: string | null;
  };
  changeNote?: string | null;
}): Promise<RepairRecord | null> {
  const now = new Date().toISOString();
  if (env.isSupabaseConfigured()) {
    const sb = getSb();
    const { data: current, error: fetchErr } = await sb
      .from("repairs")
      .select("*")
      .eq("workshop_id", params.workshopId)
      .eq("id", params.repairId)
      .maybeSingle();
    if (fetchErr || !current) return null;
    const prevVer = Number((current as RepairRecord).version || 1);

    // Snapshot previous state
    const { error: verErr } = await sb.from("repair_versions").insert({
      workshop_id: params.workshopId,
      repair_id: params.repairId,
      version: prevVer,
      symptom: current.symptom,
      cause: current.cause,
      fix: current.fix,
      parts: current.parts || [],
      downtime_minutes: current.downtime_minutes,
      noticed_first: current.noticed_first || null,
      ruled_out: current.ruled_out || null,
      beginner_pitfall: current.beginner_pitfall || null,
      edited_by: params.actor.userId,
      edited_by_name: params.actor.name,
      change_note: params.changeNote || null,
    });
    if (verErr && isMissingRelationOrCol(verErr)) throw new Error(MIGRATION_V4_HINT);

    // Technician edits to an approved record require re-approval.
    const nextStatus =
      current.status === "approved" && params.actor.role !== "owner"
        ? "pending"
        : current.status;

    const { data: updated, error: updErr } = await sb
      .from("repairs")
      .update({
        ...params.patch,
        version: prevVer + 1,
        status: nextStatus,
        updated_at: now,
      })
      .eq("workshop_id", params.workshopId)
      .eq("id", params.repairId)
      .select("*")
      .maybeSingle();
    if (updErr) {
      if (isMissingRelationOrCol(updErr)) throw new Error(MIGRATION_V4_HINT);
      throw new Error(updErr.message);
    }
    return (updated as RepairRecord) || null;
  }

  const db = readLocal();
  const hit = (db.repairs || []).find(
    (r) => r.workshop_id === params.workshopId && r.id === params.repairId
  );
  if (!hit) return null;
  if (!db.repair_versions) db.repair_versions = [];
  const prevVer = hit.version || 1;
  db.repair_versions.unshift({
    id: crypto.randomUUID(),
    workshop_id: params.workshopId,
    repair_id: params.repairId,
    version: prevVer,
    symptom: hit.symptom,
    cause: hit.cause,
    fix: hit.fix,
    parts: hit.parts || [],
    downtime_minutes: hit.downtime_minutes,
    noticed_first: hit.noticed_first || null,
    ruled_out: hit.ruled_out || null,
    beginner_pitfall: hit.beginner_pitfall || null,
    edited_by: params.actor.userId,
    edited_by_name: params.actor.name,
    change_note: params.changeNote || null,
    created_at: now,
  });
  Object.assign(hit, params.patch);
  hit.version = prevVer + 1;
  hit.updated_at = now;
  if (hit.status === "approved" && params.actor.role !== "owner") {
    hit.status = "pending";
  }
  writeLocal(db);
  return hit;
}

export async function listRepairVersions(
  workshopId: string,
  repairId: string
): Promise<RepairVersionRecord[]> {
  if (env.isSupabaseConfigured()) {
    const { data, error } = await getSb()
      .from("repair_versions")
      .select("*")
      .eq("workshop_id", workshopId)
      .eq("repair_id", repairId)
      .order("version", { ascending: false });
    if (error || !data) return [];
    return data as RepairVersionRecord[];
  }
  const db = readLocal();
  return (db.repair_versions || [])
    .filter((v) => v.workshop_id === workshopId && v.repair_id === repairId)
    .sort((a, b) => b.version - a.version);
}

// ---------------------------------------------------------------------------
// #6 Preventive Maintenance Schedules
// ---------------------------------------------------------------------------
export async function listPmSchedules(workshopId: string): Promise<PmSchedule[]> {
  if (env.isSupabaseConfigured()) {
    const { data, error } = await getSb()
      .from("pm_schedules")
      .select("*, machines(name)")
      .eq("workshop_id", workshopId)
      .order("next_due_at", { ascending: true });
    if (error || !data) return [];
    return data.map((row) => {
      const { machines, ...rest } = row as PmSchedule & { machines?: { name?: string } | null };
      return { ...rest, machine_name: machines?.name || rest.machine_name };
    });
  }
  const db = readLocal();
  return (db.pm_schedules || [])
    .filter((p) => p.workshop_id === workshopId)
    .sort((a, b) => a.next_due_at.localeCompare(b.next_due_at));
}

export async function createPmSchedule(params: {
  workshopId: string;
  machineId: string;
  machineName?: string;
  title: string;
  intervalDays: number;
  sourceFault?: string | null;
  assignedTo?: string | null;
}): Promise<PmSchedule> {
  const nextDue = new Date(Date.now() + params.intervalDays * 86400_000).toISOString();
  if (env.isSupabaseConfigured()) {
    const { data, error } = await getSb()
      .from("pm_schedules")
      .insert({
        workshop_id: params.workshopId,
        machine_id: params.machineId,
        title: params.title,
        interval_days: params.intervalDays,
        next_due_at: nextDue,
        source_fault: params.sourceFault || null,
        assigned_to: params.assignedTo || null,
        status: "active",
      })
      .select("*")
      .single();
    if (error) {
      if (isMissingRelationOrCol(error)) throw new Error(MIGRATION_V4_HINT);
      throw new Error(error.message);
    }
    return { ...(data as PmSchedule), machine_name: params.machineName };
  }
  const db = readLocal();
  if (!db.pm_schedules) db.pm_schedules = [];
  const created: PmSchedule = {
    id: crypto.randomUUID(),
    workshop_id: params.workshopId,
    machine_id: params.machineId,
    machine_name: params.machineName,
    title: params.title,
    interval_days: params.intervalDays,
    next_due_at: nextDue,
    source_fault: params.sourceFault || null,
    assigned_to: params.assignedTo || null,
    status: "active",
    last_completed_at: null,
    created_at: new Date().toISOString(),
  };
  db.pm_schedules.push(created);
  writeLocal(db);
  return created;
}

export async function updatePmScheduleAction(params: {
  workshopId: string;
  scheduleId: string;
  action: "complete" | "pause" | "resume";
}): Promise<PmSchedule | null> {
  const now = new Date().toISOString();
  if (env.isSupabaseConfigured()) {
    const sb = getSb();
    const { data: existing } = await sb
      .from("pm_schedules")
      .select("*")
      .eq("workshop_id", params.workshopId)
      .eq("id", params.scheduleId)
      .maybeSingle();
    if (!existing) return null;
    const patch =
      params.action === "complete"
        ? {
            last_completed_at: now,
            next_due_at: new Date(
              Date.now() + Number(existing.interval_days || 30) * 86400_000
            ).toISOString(),
            status: "active",
          }
        : { status: params.action === "pause" ? "paused" : "active" };
    const { data, error } = await sb
      .from("pm_schedules")
      .update(patch)
      .eq("workshop_id", params.workshopId)
      .eq("id", params.scheduleId)
      .select("*")
      .maybeSingle();
    if (error) {
      if (isMissingRelationOrCol(error)) throw new Error(MIGRATION_V4_HINT);
      throw new Error(error.message);
    }
    return (data as PmSchedule) || null;
  }
  const db = readLocal();
  const hit = (db.pm_schedules || []).find(
    (p) => p.workshop_id === params.workshopId && p.id === params.scheduleId
  );
  if (!hit) return null;
  if (params.action === "complete") {
    hit.last_completed_at = now;
    hit.next_due_at = new Date(Date.now() + hit.interval_days * 86400_000).toISOString();
    hit.status = "active";
  } else {
    hit.status = params.action === "pause" ? "paused" : "active";
  }
  writeLocal(db);
  return hit;
}

// ---------------------------------------------------------------------------
// #9 Training Certificates & Danger Stop Expiry
// ---------------------------------------------------------------------------
export async function listTrainingCerts(workshopId: string): Promise<TrainingCert[]> {
  if (env.isSupabaseConfigured()) {
    const { data, error } = await getSb()
      .from("training_certs")
      .select("*")
      .eq("workshop_id", workshopId)
      .order("issued_at", { ascending: false });
    if (error || !data) return [];
    return data as TrainingCert[];
  }
  const db = readLocal();
  return (db.training_certs || []).filter((c) => c.workshop_id === workshopId);
}

export async function issueTrainingCert(params: {
  workshopId: string;
  userId: string;
  userName: string;
  machineId: string;
  machineName: string | null;
  repairId?: string | null;
  score: number;
  validityDays: number;
}): Promise<TrainingCert> {
  const passed = params.score >= 70;
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + params.validityDays * 86400_000).toISOString();
  if (env.isSupabaseConfigured()) {
    const { data, error } = await getSb()
      .from("training_certs")
      .insert({
        workshop_id: params.workshopId,
        user_id: params.userId,
        user_name: params.userName,
        machine_id: params.machineId,
        machine_name: params.machineName,
        repair_id: params.repairId || null,
        score: params.score,
        passed,
        issued_at: now,
        expires_at: expiresAt,
        revoked: false,
      })
      .select("*")
      .single();
    if (error) {
      if (isMissingRelationOrCol(error)) throw new Error(MIGRATION_V4_HINT);
      throw new Error(error.message);
    }
    return data as TrainingCert;
  }
  const db = readLocal();
  if (!db.training_certs) db.training_certs = [];
  const created: TrainingCert = {
    id: crypto.randomUUID(),
    workshop_id: params.workshopId,
    user_id: params.userId,
    user_name: params.userName,
    machine_id: params.machineId,
    machine_name: params.machineName,
    repair_id: params.repairId || null,
    score: params.score,
    passed,
    issued_at: now,
    expires_at: expiresAt,
    revoked: false,
  };
  db.training_certs.unshift(created);
  writeLocal(db);
  return created;
}

export async function setCertRevoked(params: {
  workshopId: string;
  certId: string;
  revoked: boolean;
}): Promise<TrainingCert | null> {
  if (env.isSupabaseConfigured()) {
    const { data, error } = await getSb()
      .from("training_certs")
      .update({ revoked: params.revoked })
      .eq("workshop_id", params.workshopId)
      .eq("id", params.certId)
      .select("*")
      .maybeSingle();
    if (error) {
      if (isMissingRelationOrCol(error)) throw new Error(MIGRATION_V4_HINT);
      throw new Error(error.message);
    }
    return (data as TrainingCert) || null;
  }
  const db = readLocal();
  const hit = (db.training_certs || []).find(
    (c) => c.workshop_id === params.workshopId && c.id === params.certId
  );
  if (!hit) return null;
  hit.revoked = params.revoked;
  writeLocal(db);
  return hit;
}

export async function hasActiveCertForMachine(
  workshopId: string,
  userId: string,
  machineId: string
): Promise<boolean> {
  const certs = await listTrainingCerts(workshopId);
  const now = Date.now();
  return certs.some(
    (c) =>
      c.user_id === userId &&
      c.machine_id === machineId &&
      c.passed &&
      !c.revoked &&
      new Date(c.expires_at).getTime() > now
  );
}

// ---------------------------------------------------------------------------
// #21 Staff User Admin CRUD
// ---------------------------------------------------------------------------
export async function createStaffUser(params: {
  workshopId: string;
  name: string;
  role: UserRecord["role"];
  pinHash: string;
  preferredLang: UserRecord["preferred_lang"];
  phone?: string | null;
  shift?: string | null;
}): Promise<UserRecord> {
  if (env.isSupabaseConfigured()) {
    const base = {
      workshop_id: params.workshopId,
      name: params.name,
      role: params.role,
      pin_hash: params.pinHash,
      preferred_lang: params.preferredLang,
      is_sample: false,
    };
    const ext = {
      ...base,
      phone: params.phone || null,
      shift: params.shift || "General",
      is_active: true,
    };
    const sb = getSb();
    let { data, error } = await sb.from("users").insert(ext).select("*").single();
    if (error && isMissingRelationOrCol(error)) {
      ({ data, error } = await sb.from("users").insert(base).select("*").single());
    }
    if (error) throw new Error(error.message);
    return data as UserRecord;
  }
  const db = readLocal();
  if (!db.users) db.users = [];
  const created: UserRecord = {
    id: crypto.randomUUID(),
    workshop_id: params.workshopId,
    name: params.name,
    role: params.role,
    pin_hash: params.pinHash,
    preferred_lang: params.preferredLang,
    is_sample: false,
    created_at: new Date().toISOString(),
    phone: params.phone || null,
    shift: params.shift || "General",
    is_active: true,
  };
  db.users.push(created);
  writeLocal(db);
  return created;
}

export async function updateStaffUser(params: {
  workshopId: string;
  userId: string;
  patch: Partial<{
    name: string;
    role: UserRecord["role"];
    pin_hash: string;
    preferred_lang: UserRecord["preferred_lang"];
    phone: string | null;
    shift: string | null;
    is_active: boolean;
  }>;
}): Promise<UserRecord | null> {
  if (env.isSupabaseConfigured()) {
    const { data, error } = await getSb()
      .from("users")
      .update(params.patch)
      .eq("workshop_id", params.workshopId)
      .eq("id", params.userId)
      .select("*")
      .maybeSingle();
    if (error) {
      if (isMissingRelationOrCol(error)) throw new Error(MIGRATION_V4_HINT);
      throw new Error(error.message);
    }
    return (data as UserRecord) || null;
  }
  const db = readLocal();
  const hit = (db.users || []).find(
    (u) => u.workshop_id === params.workshopId && u.id === params.userId
  );
  if (!hit) return null;
  Object.assign(hit, params.patch);
  writeLocal(db);
  return hit;
}

// ---------------------------------------------------------------------------
// #20 Open Fault SLA update
// ---------------------------------------------------------------------------
export async function updateFaultSla(params: {
  workshopId: string;
  faultId: string;
  patch: Record<string, unknown>;
}): Promise<Record<string, unknown> | null> {
  if (env.isSupabaseConfigured()) {
    const { data, error } = await getSb()
      .from("open_faults")
      .update(params.patch)
      .eq("workshop_id", params.workshopId)
      .eq("id", params.faultId)
      .select("*")
      .maybeSingle();
    if (error) {
      if (isMissingRelationOrCol(error)) throw new Error(MIGRATION_V4_HINT);
      throw new Error(error.message);
    }
    return (data as Record<string, unknown>) || null;
  }
  const db = readLocal();
  const hit = (db.open_faults || []).find(
    (f) => f.workshop_id === params.workshopId && f.id === params.faultId
  );
  if (!hit) return null;
  Object.assign(hit, params.patch);
  writeLocal(db);
  return hit;
}

// ---------------------------------------------------------------------------
// #18 Webhook deliveries
// ---------------------------------------------------------------------------
export async function logWebhookDelivery(entry: Omit<WebhookDelivery, "id" | "created_at">): Promise<void> {
  try {
    if (env.isSupabaseConfigured()) {
      await getSb().from("webhook_deliveries").insert(entry);
      return;
    }
    const db = readLocal();
    if (!db.webhook_deliveries) db.webhook_deliveries = [];
    db.webhook_deliveries.unshift({
      ...entry,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    });
    db.webhook_deliveries = db.webhook_deliveries.slice(0, 100);
    writeLocal(db);
  } catch {
    // Non-blocking
  }
}

export async function listWebhookDeliveries(workshopId: string): Promise<WebhookDelivery[]> {
  if (env.isSupabaseConfigured()) {
    const { data, error } = await getSb()
      .from("webhook_deliveries")
      .select("*")
      .eq("workshop_id", workshopId)
      .order("created_at", { ascending: false })
      .limit(40);
    if (error || !data) return [];
    return data as WebhookDelivery[];
  }
  const db = readLocal();
  return (db.webhook_deliveries || []).filter((w) => w.workshop_id === workshopId).slice(0, 40);
}

// ---------------------------------------------------------------------------
// #19 Billing & Monthly API Usage Metering
// ---------------------------------------------------------------------------
export async function getMonthlyApiUsage(workshopId: string): Promise<number> {
  const mk = currentMonthKey();
  if (env.isSupabaseConfigured()) {
    const { data, error } = await getSb()
      .from("api_usage_monthly")
      .select("calls_count")
      .eq("workshop_id", workshopId)
      .eq("month_key", mk)
      .maybeSingle();
    if (error || !data) return 0;
    return Number(data.calls_count || 0);
  }
  const db = readLocal();
  const hit = (db.api_usage_monthly || []).find(
    (u) => u.workshop_id === workshopId && u.month_key === mk
  );
  return hit?.calls_count || 0;
}

export async function listBillingRecords(workshopId: string): Promise<BillingRecord[]> {
  if (env.isSupabaseConfigured()) {
    const { data, error } = await getSb()
      .from("billing_records")
      .select("*")
      .eq("workshop_id", workshopId)
      .order("created_at", { ascending: false })
      .limit(20);
    if (error || !data) return [];
    return data as BillingRecord[];
  }
  const db = readLocal();
  return (db.billing_records || []).filter((b) => b.workshop_id === workshopId);
}

export async function createBillingRecord(
  params: Omit<BillingRecord, "id" | "created_at">
): Promise<BillingRecord> {
  if (env.isSupabaseConfigured()) {
    const { data, error } = await getSb()
      .from("billing_records")
      .insert(params)
      .select("*")
      .single();
    if (error) {
      if (isMissingRelationOrCol(error)) throw new Error(MIGRATION_V4_HINT);
      throw new Error(error.message);
    }
    return data as BillingRecord;
  }
  const db = readLocal();
  if (!db.billing_records) db.billing_records = [];
  const created: BillingRecord = {
    ...params,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };
  db.billing_records.unshift(created);
  writeLocal(db);
  return created;
}

// ---------------------------------------------------------------------------
// #15 Multi-Plant / Fleet Groups
// ---------------------------------------------------------------------------
export async function listFleetGroups(workshopId: string): Promise<PlantGroup[]> {
  if (env.isSupabaseConfigured()) {
    const sb = getSb();
    const { data: groups, error } = await sb
      .from("plant_groups")
      .select("*")
      .eq("owner_workshop_id", workshopId);
    if (error || !groups) return [];
    const results: PlantGroup[] = [];
    for (const g of groups as PlantGroup[]) {
      const { data: plants } = await sb
        .from("workshop_plant_links")
        .select("*")
        .eq("group_id", g.id);
      results.push({ ...g, plants: (plants as PlantLink[]) || [] });
    }
    return results;
  }
  const db = readLocal();
  return (db.plant_groups || [])
    .filter((g) => g.owner_workshop_id === workshopId)
    .map((g) => ({
      ...g,
      plants: (db.workshop_plant_links || []).filter((l) => l.group_id === g.id),
    }));
}

export async function createOrLinkPlant(params: {
  ownerWorkshopId: string;
  ownerWorkshopCode: string;
  ownerWorkshopName: string;
  groupName: string;
  targetWorkshop: Workshop;
}): Promise<PlantGroup> {
  if (env.isSupabaseConfigured()) {
    const sb = getSb();
    const { data: existing } = await sb
      .from("plant_groups")
      .select("*")
      .eq("owner_workshop_id", params.ownerWorkshopId)
      .maybeSingle();
    let group = existing as PlantGroup | null;
    if (!group) {
      const { data, error } = await sb
        .from("plant_groups")
        .insert({ name: params.groupName, owner_workshop_id: params.ownerWorkshopId })
        .select("*")
        .single();
      if (error) {
        if (isMissingRelationOrCol(error)) throw new Error(MIGRATION_V4_HINT);
        throw new Error(error.message);
      }
      group = data as PlantGroup;
      await sb.from("workshop_plant_links").upsert({
        group_id: group.id,
        workshop_id: params.ownerWorkshopId,
        workshop_code: params.ownerWorkshopCode,
        workshop_name: params.ownerWorkshopName,
      });
    }
    await sb.from("workshop_plant_links").upsert({
      group_id: group.id,
      workshop_id: params.targetWorkshop.id,
      workshop_code: params.targetWorkshop.code,
      workshop_name: params.targetWorkshop.name,
    });
    const { data: plants } = await sb
      .from("workshop_plant_links")
      .select("*")
      .eq("group_id", group.id);
    return { ...group, plants: (plants as PlantLink[]) || [] };
  }

  const db = readLocal();
  if (!db.plant_groups) db.plant_groups = [];
  if (!db.workshop_plant_links) db.workshop_plant_links = [];
  let group = db.plant_groups.find((g) => g.owner_workshop_id === params.ownerWorkshopId);
  if (!group) {
    group = {
      id: crypto.randomUUID(),
      name: params.groupName,
      owner_workshop_id: params.ownerWorkshopId,
      created_at: new Date().toISOString(),
    };
    db.plant_groups.push(group);
    db.workshop_plant_links.push({
      id: crypto.randomUUID(),
      group_id: group.id,
      workshop_id: params.ownerWorkshopId,
      workshop_code: params.ownerWorkshopCode,
      workshop_name: params.ownerWorkshopName,
      created_at: new Date().toISOString(),
    });
  }
  if (
    !db.workshop_plant_links.some(
      (l) => l.group_id === group!.id && l.workshop_id === params.targetWorkshop.id
    )
  ) {
    db.workshop_plant_links.push({
      id: crypto.randomUUID(),
      group_id: group.id,
      workshop_id: params.targetWorkshop.id,
      workshop_code: params.targetWorkshop.code,
      workshop_name: params.targetWorkshop.name,
      created_at: new Date().toISOString(),
    });
  }
  writeLocal(db);
  return {
    ...group,
    plants: db.workshop_plant_links.filter((l) => l.group_id === group!.id),
  };
}

// ---------------------------------------------------------------------------
// #16 Extended White-Label & Settings Updater
// ---------------------------------------------------------------------------
export async function updateExtendedSettings(
  workshopId: string,
  patch: Partial<WorkshopSettings>
): Promise<WorkshopSettings | null> {
  if (env.isSupabaseConfigured()) {
    const sb = getSb();
    const { data, error } = await sb
      .from("workshop_settings")
      .upsert(
        { workshop_id: workshopId, ...patch, updated_at: new Date().toISOString() },
        { onConflict: "workshop_id" }
      )
      .select("*")
      .maybeSingle();
    if (error) {
      if (isMissingRelationOrCol(error)) {
        // Fallback to core columns only so basic downtime settings never break
        const { data: core } = await sb
          .from("workshop_settings")
          .upsert(
            {
              workshop_id: workshopId,
              downtime_rate_per_hour: patch.downtime_rate_per_hour ?? 1500,
              currency_symbol: patch.currency_symbol ?? "₹",
              updated_at: new Date().toISOString(),
            },
            { onConflict: "workshop_id" }
          )
          .select("*")
          .maybeSingle();
        return (core as WorkshopSettings) || null;
      }
      throw new Error(error.message);
    }
    return (data as WorkshopSettings) || null;
  }
  const db = readLocal();
  if (!db.workshop_settings) db.workshop_settings = [];
  let hit = db.workshop_settings.find((s) => s.workshop_id === workshopId);
  if (!hit) {
    hit = {
      workshop_id: workshopId,
      downtime_rate_per_hour: patch.downtime_rate_per_hour ?? 1500,
      currency_symbol: patch.currency_symbol ?? "₹",
      updated_at: new Date().toISOString(),
    };
    db.workshop_settings.push(hit);
  }
  Object.assign(hit, patch, { updated_at: new Date().toISOString() });
  writeLocal(db);
  return hit;
}
