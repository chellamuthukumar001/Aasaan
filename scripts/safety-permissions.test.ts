import assert from "node:assert/strict";
import { isAuthorizedBetaTester } from "../src/lib/auth";
import {
  canAccessFullRepair,
  DEFAULT_DANGER_WARNING,
  sanitizeRepairForUser,
} from "../src/lib/safety";
import {
  CreateMachineChangeSchema,
  ReviewMatchRejectionSchema,
  SaveRepairSchema,
  UpdateRepairDangerSchema,
} from "../src/lib/schemas";
import type { RepairRecord } from "../src/lib/types";

function makeDangerousRepair(): RepairRecord {
  return {
    id: "repair-danger-1",
    record_code: "FIX-9999",
    workshop_id: "ws-1",
    machine_id: "m-1",
    machine_name: "440V Control Panel",
    symptom: "Arc flash and burning smell",
    cause: "Loose HV busbar terminal",
    fix: "De-energize upstream breaker, discharge capacitors, torque busbar to 18 Nm.",
    parts: ["Busbar Lug 50mm"],
    downtime_minutes: 120,
    language: "ta-IN",
    transcript: "Secret HV repair transcript",
    audio_path: "workshops/ws-1/audio/hv.webm",
    audio_mime: "audio/webm",
    technician_id: "tech-1",
    technician_name: "Murugan",
    status: "approved",
    reviewed_by: "owner-1",
    reviewed_at: new Date().toISOString(),
    review_note: "Owner verified HV lock",
    consent_given: true,
    is_sample: false,
    created_at: new Date().toISOString(),
    noticed_first: "Ozone smell before tripping",
    ruled_out: "Faulty indicator lamp",
    beginner_pitfall: "Touching capacitor bank before discharge",
    sound_audio_path: "workshops/ws-1/sound/hv.webm",
    sound_audio_mime: "audio/webm",
    is_dangerous: true,
    danger_warning: "440V hazard — do not open panel.",
    danger_contact_name: "Murugan (Lead Tech)",
    danger_contact_phone: "+91-9876543210",
    trained_user_ids: ["worker-trained"],
  };
}

function main() {
  const dangerous = makeDangerousRepair();

  const untrainedWorker = { userId: "worker-untrained", role: "worker" as const };
  const trainedWorker = { userId: "worker-trained", role: "worker" as const };
  const technician = { userId: "tech-2", role: "technician" as const };
  const owner = { userId: "owner-1", role: "owner" as const };

  // 1. Danger stop access matrix
  assert.equal(canAccessFullRepair(untrainedWorker, dangerous), false);
  assert.equal(canAccessFullRepair(trainedWorker, dangerous), true);
  assert.equal(canAccessFullRepair(technician, dangerous), true);
  assert.equal(canAccessFullRepair(owner, dangerous), true);

  // Non-dangerous repair must remain open to workers
  const safeRepair = { ...dangerous, is_dangerous: false, trained_user_ids: [] };
  assert.equal(canAccessFullRepair(untrainedWorker, safeRepair), true);

  // 2. Sanitization strips EVERY piece of sensitive fix data for untrained workers
  const sanitized = sanitizeRepairForUser(untrainedWorker, dangerous);
  assert.equal(sanitized.danger_blocked, true);
  assert.equal(sanitized.is_dangerous, true);
  assert.equal(sanitized.danger_warning, "440V hazard — do not open panel.");
  assert.equal(sanitized.danger_contact_name, "Murugan (Lead Tech)");
  assert.equal(sanitized.danger_contact_phone, "+91-9876543210");
  assert.equal(sanitized.symptom, null);
  assert.equal(sanitized.cause, null);
  assert.equal(sanitized.fix, null);
  assert.deepEqual(sanitized.parts, []);
  assert.equal(sanitized.transcript, "");
  assert.equal(sanitized.noticed_first, null);
  assert.equal(sanitized.ruled_out, null);
  assert.equal(sanitized.beginner_pitfall, null);
  assert.equal(sanitized.audio_path, null);
  assert.equal(sanitized.sound_audio_path, null);
  assert.equal(sanitized.downtime_minutes, null);
  assert.equal(sanitized.review_note, null);
  assert.deepEqual(sanitized.trained_user_ids, []);

  // Default warning when owner leaves warning blank
  const blankWarning = sanitizeRepairForUser(untrainedWorker, {
    ...dangerous,
    danger_warning: null,
  });
  assert.equal(blankWarning.danger_warning, DEFAULT_DANGER_WARNING);

  // Trained worker / tech / owner still get full record
  assert.equal(sanitizeRepairForUser(trainedWorker, dangerous).fix, dangerous.fix);
  assert.equal(sanitizeRepairForUser(technician, dangerous).fix, dangerous.fix);
  assert.equal(sanitizeRepairForUser(owner, dangerous).fix, dangerous.fix);

  // 3. Schema guard checks
  assert.equal(
    SaveRepairSchema.safeParse({
      machine_id: "m-1",
      transcript: "test",
      consent_given: false,
    }).success,
    false,
    "Saving without voice consent must fail"
  );
  assert.equal(
    SaveRepairSchema.safeParse({
      machine_id: "m-1",
      transcript: "test",
      consent_given: true,
      force_pending: true,
    }).success,
    true,
    "force_pending draft flag must pass"
  );
  assert.equal(
    ReviewMatchRejectionSchema.safeParse({ status: "pending" }).success,
    false,
    "Owner review must only accept approved or dismissed"
  );
  assert.equal(
    CreateMachineChangeSchema.safeParse({
      machine_id: "m-1",
      change_type: "part",
      summary: "Replaced spindle bearing",
    }).success,
    true
  );
  assert.equal(
    UpdateRepairDangerSchema.safeParse({
      is_dangerous: true,
      danger_warning: "High voltage",
      trained_user_ids: ["worker-trained"],
    }).success,
    true
  );

  // 4. Beta tester server authorisation checks
  const prevIds = process.env.BETA_TESTER_USER_IDS;
  const prevCodes = process.env.BETA_TESTER_CODES;
  delete process.env.BETA_TESTER_USER_IDS;
  delete process.env.BETA_TESTER_CODES;

  assert.equal(
    isAuthorizedBetaTester({
      userId: "owner-1",
      workshopCode: "SHK01",
      role: "owner",
    }),
    true,
    "Owner allowed when no allowlist env is set"
  );
  assert.equal(
    isAuthorizedBetaTester({
      userId: "worker-1",
      workshopCode: "SHK01",
      role: "worker",
    }),
    false,
    "Worker strictly blocked from Beta Lab"
  );
  assert.equal(
    isAuthorizedBetaTester({
      userId: "tech-1",
      workshopCode: "SHK01",
      role: "technician",
    }),
    false,
    "Technician blocked by default unless allowlisted"
  );

  process.env.BETA_TESTER_USER_IDS = "tech-1";
  assert.equal(
    isAuthorizedBetaTester({
      userId: "tech-1",
      workshopCode: "SHK01",
      role: "technician",
    }),
    true,
    "Allowlisted technician permitted"
  );
  assert.equal(
    isAuthorizedBetaTester({
      userId: "worker-1",
      workshopCode: "SHK01",
      role: "worker",
    }),
    false,
    "Workers stay blocked even if allowlist is set"
  );

  // Restore env
  if (prevIds === undefined) delete process.env.BETA_TESTER_USER_IDS;
  else process.env.BETA_TESTER_USER_IDS = prevIds;
  if (prevCodes === undefined) delete process.env.BETA_TESTER_CODES;
  else process.env.BETA_TESTER_CODES = prevCodes;

  console.log("✅ All Danger Stop & permission tests passed!");
}

main();
