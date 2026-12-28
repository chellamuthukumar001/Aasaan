import assert from "node:assert/strict";
import { computeRoiMetrics } from "../src/lib/analytics";
import { estimateAudioKb, getRecommendedAudioBitrate } from "../src/lib/audio-compress";
import { PLAN_CATALOG, currentMonthKey } from "../src/lib/billing";
import { getUiStrings23 } from "../src/lib/i18n-ui";
import { KNOWLEDGE_PACKS } from "../src/lib/knowledge-packs";
import { ALL_LANG_CODES } from "../src/lib/languages";
import { checkRateLimit, clearRateLimit } from "../src/lib/rate-limit";
import { formatWatiTarget } from "../src/lib/wati";
import {
  CreatePmScheduleSchema,
  CreateStaffUserSchema,
  EditRepairSchema,
  IssueCertSchema,
  UpdateFaultSlaSchema,
} from "../src/lib/schemas";
import type { RepairRecord } from "../src/lib/types";

function main() {
  // 1. All 23 Indian languages have native UI string dictionaries
  assert.equal(ALL_LANG_CODES.length, 23);
  for (const code of ALL_LANG_CODES) {
    const s = getUiStrings23(code);
    assert.ok(s.home && s.isolatePower && s.noFixFound, `Missing UI strings for ${code}`);
  }

  // 2. ROI & MTTR calculation
  const mockRepairs = [
    { status: "approved", downtime_minutes: 30 },
    { status: "approved", downtime_minutes: 60 },
    { status: "pending", downtime_minutes: 200 },
  ] as unknown as RepairRecord[];
  const roi = computeRoiMetrics(mockRepairs, 2000, 90);
  assert.equal(roi.currentMttrMinutes, 45);
  assert.equal(roi.minutesSavedPerRepair, 45);
  assert.equal(roi.totalMinutesSaved, 90);
  assert.equal(roi.estimatedSavingsInr, 3000);
  assert.equal(roi.approvedCoveragePct, 67);

  // 3. Rate limiter blocks after limit
  const rlKey = "test:rl:key";
  clearRateLimit(rlKey);
  assert.equal(checkRateLimit({ key: rlKey, limit: 2, windowMs: 60_000 }).allowed, true);
  assert.equal(checkRateLimit({ key: rlKey, limit: 2, windowMs: 60_000 }).allowed, true);
  assert.equal(checkRateLimit({ key: rlKey, limit: 2, windowMs: 60_000 }).allowed, false);
  clearRateLimit(rlKey);

  // 4. Billing catalog & month key
  assert.equal(PLAN_CATALOG.starter.priceInrMonthly, 2999);
  assert.equal(PLAN_CATALOG.growth.maxMachines, 60);
  assert.match(currentMonthKey(), /^\d{4}-\d{2}$/);

  // 5. Starter knowledge packs integrity
  assert.ok(KNOWLEDGE_PACKS.length >= 3);
  for (const p of KNOWLEDGE_PACKS) {
    assert.ok(p.items.length >= 1, `Pack ${p.id} must have items`);
  }

  // 6. Audio compression guidance
  assert.equal(getRecommendedAudioBitrate("2g"), 16000);
  assert.equal(getRecommendedAudioBitrate("3g"), 24000);
  assert.ok(estimateAudioKb(60, 24000) < 200);

  // 7. V4 Zod schemas
  assert.equal(CreateStaffUserSchema.safeParse({ name: "Arjun", role: "worker", pin: "7890" }).success, true);
  assert.equal(CreateStaffUserSchema.safeParse({ name: "Arjun", role: "worker", pin: "ab" }).success, false);
  assert.equal(CreatePmScheduleSchema.safeParse({ machine_id: "m1", title: "Grease bearing", interval_days: 15 }).success, true);
  assert.equal(IssueCertSchema.safeParse({ user_id: "u1", machine_id: "m1", score: 82 }).success, true);
  assert.equal(UpdateFaultSlaSchema.safeParse({ severity: "high", sla_hours: 4 }).success, true);
  assert.equal(EditRepairSchema.safeParse({ fix: "Tighten relay terminal", change_note: "Updated torque" }).success, true);

  // 8. Wati target formatting (sandbox & production)
  assert.equal(formatWatiTarget("+91 98765 43210", true), "sandbox:919876543210");
  assert.equal(formatWatiTarget("sandbox:+91-9876543210", false), "sandbox:919876543210");
  assert.equal(formatWatiTarget("+91 98765 43210", false), "919876543210");

  console.log("✅ All v4 product feature tests passed!");
}

main();
