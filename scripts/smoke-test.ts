import assert from "node:assert/strict";
import {
  createSessionToken,
  hashPin,
  verifyPin,
  verifySessionToken,
} from "../src/lib/auth";
import {
  DEMO_IDS,
  getMachineByQrId,
  listMachines,
  listRepairs,
} from "../src/lib/db";
import { MatchOutputSchema, RepairExtractionSchema } from "../src/lib/schemas";

async function main() {
  // 1. PIN hashing + verification
  const hashed = hashPin("2222");
  assert.equal(verifyPin("2222", hashed), true, "Correct PIN must verify");
  assert.equal(verifyPin("9999", hashed), false, "Wrong PIN must fail");

  // 2. Signed session token + tamper rejection
  const token = createSessionToken({
    userId: DEMO_IDS.uRajesh,
    workshopId: DEMO_IDS.wsShakti,
    workshopCode: "SHK01",
    workshopName: "Shakti Precision Works (SAMPLE)",
    name: "Rajesh (Worker)",
    role: "worker",
    preferredLang: "hi-IN",
  });
  const verified = verifySessionToken(token);
  assert.ok(verified, "Valid session token should decode");
  assert.equal(verified.workshopCode, "SHK01");
  assert.equal(
    verifySessionToken(token.slice(0, -2) + "XX"),
    null,
    "Tampered session token must be rejected"
  );

  // 3. Strict Repair extraction schema
  const validExt = RepairExtractionSchema.safeParse({
    machine: "CNC Spindle Mill #1",
    symptom: "Noise",
    cause: null,
    fix: "Replaced bearing",
    parts: ["6205 Bearing"],
    downtime_minutes: 45,
    language: "ta-IN",
    transcript: "raw speech",
  });
  assert.equal(validExt.success, true, "Valid extraction should pass Zod");

  const invalidExt = RepairExtractionSchema.safeParse({
    machine: "CNC",
    symptom: null,
    cause: null,
    fix: null,
    parts: [],
    downtime_minutes: -10,
    language: "ta-IN",
    transcript: "raw speech",
  });
  assert.equal(invalidExt.success, false, "Negative downtime must fail Zod");

  // 4. Match output max 3 guard
  const tooMany = MatchOutputSchema.safeParse({
    matches: [
      { record_id: "FIX-1", confidence: "high" },
      { record_id: "FIX-2", confidence: "high" },
      { record_id: "FIX-3", confidence: "medium" },
      { record_id: "FIX-4", confidence: "medium" },
    ],
    uncertain: false,
  });
  assert.equal(tooMany.success, false, "More than 3 matches must fail Zod");

  // 5. Multi-tenant isolation checks on DB adapter
  const shkMachines = await listMachines(DEMO_IDS.wsShakti);
  assert.equal(
    shkMachines.some((m) => m.qr_id === "VNK-PRS-09"),
    false,
    "SHK01 must never see VNK02 machines"
  );

  const crossQr = await getMachineByQrId(DEMO_IDS.wsShakti, "VNK-PRS-09");
  assert.equal(crossQr, null, "Cross-workshop QR lookup must return null");

  const shkApproved = await listRepairs({
    workshopId: DEMO_IDS.wsShakti,
    status: "approved",
  });
  assert.equal(
    shkApproved.some((r) => r.record_code === "FIX-2001"),
    false,
    "SHK01 must never see VNK02 repairs"
  );
  assert.equal(
    shkApproved.some((r) => r.status === "pending"),
    false,
    "Approved filter must exclude pending repairs"
  );

  console.log("✅ All Aasaan smoke tests passed!");
}

main().catch((err) => {
  console.error("❌ Smoke test failed:", err);
  process.exit(1);
});
