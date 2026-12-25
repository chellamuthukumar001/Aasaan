import { recordTelemetry } from "./db";
import type { SarvamTelemetryEntry, TelemetryCapability } from "./types";

export interface TelemetryEvent {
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
}

// Fire-and-forget safe telemetry logger — never crashes the user flow
export async function logSarvamTelemetry(
  workshopId: string,
  event: TelemetryEvent
): Promise<void> {
  try {
    await recordTelemetry({ workshopId, ...event });
  } catch (err) {
    console.warn(
      "[beta.telemetry] write skipped:",
      err instanceof Error ? err.message : err
    );
  }
}

export interface CapabilitySummary {
  capability: TelemetryCapability;
  total: number;
  succeeded: number;
  failed: number;
  fallbacks: number;
  successRate: number; // 0..100
  avgLatencyMs: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  lastModel: string;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)
  );
  return sorted[idx];
}

export function summarizeTelemetry(
  entries: SarvamTelemetryEntry[]
): CapabilitySummary[] {
  const order: TelemetryCapability[] = [
    "stt",
    "extract",
    "match",
    "translate",
    "tts",
    "probe",
  ];
  const groups = new Map<TelemetryCapability, SarvamTelemetryEntry[]>();
  for (const e of entries) {
    const arr = groups.get(e.capability) || [];
    arr.push(e);
    groups.set(e.capability, arr);
  }

  const out: CapabilitySummary[] = [];
  for (const cap of order) {
    const rows = groups.get(cap);
    if (!rows || rows.length === 0) continue;
    const total = rows.length;
    const succeeded = rows.filter((r) => r.ok).length;
    const fallbacks = rows.filter((r) => r.fallback_used).length;
    const latencies = rows.map((r) => r.latency_ms).sort((a, b) => a - b);
    const avg = Math.round(
      latencies.reduce((a, b) => a + b, 0) / Math.max(1, total)
    );
    out.push({
      capability: cap,
      total,
      succeeded,
      failed: total - succeeded,
      fallbacks,
      successRate: Math.round((succeeded / total) * 100),
      avgLatencyMs: avg,
      p50LatencyMs: percentile(latencies, 50),
      p95LatencyMs: percentile(latencies, 95),
      lastModel: rows[0].model,
    });
  }
  return out;
}
