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
  listTelemetry,
  recordTelemetry,
} from "../src/lib/db";
import { MatchOutputSchema, RepairExtractionSchema } from "../src/lib/schemas";
import { summarizeTelemetry } from "../src/lib/telemetry";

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

  // 6. Beta telemetry summarization + tenant isolation
  await recordTelemetry({
    workshopId: DEMO_IDS.wsVinayaka,
    capability: "stt",
    endpoint: "/speech-to-text",
    model: "saaras:v4",
    requestId: "req-vnk-secret",
    httpStatus: 200,
    latencyMs: 9999,
    ok: true,
  });
  const shkTel = await listTelemetry(DEMO_IDS.wsShakti, 50);
  assert.equal(
    shkTel.some((t) => t.request_id === "req-vnk-secret"),
    false,
    "SHK01 must never see VNK02 telemetry"
  );
  const summary = summarizeTelemetry([
    {
      id: "1",
      workshop_id: DEMO_IDS.wsShakti,
      capability: "stt",
      endpoint: "/speech-to-text",
      model: "saaras:v4",
      request_id: "r1",
      http_status: 200,
      latency_ms: 400,
      ok: true,
      fallback_used: false,
      error_code: null,
      language_pair: "ta-IN",
      meta: {},
      created_at: new Date().toISOString(),
    },
    {
      id: "2",
      workshop_id: DEMO_IDS.wsShakti,
      capability: "stt",
      endpoint: "/speech-to-text",
      model: "saaras:v4",
      request_id: "r2",
      http_status: 200,
      latency_ms: 1000,
      ok: true,
      fallback_used: true,
      error_code: null,
      language_pair: "ta-IN",
      meta: {},
      created_at: new Date().toISOString(),
    },
  ]);
  assert.equal(summary[0]?.avgLatencyMs, 700, "Avg latency must be 700ms");
  assert.equal(summary[0]?.fallbacks, 1, "Fallback count must be 1");

  console.log("✅ All Aasaan smoke tests passed!");
}

main().catch((err) => {
  console.error("❌ Smoke test failed:", err);
  process.exit(1);
});
