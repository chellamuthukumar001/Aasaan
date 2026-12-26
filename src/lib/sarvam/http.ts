// Shared HTTP & telemetry helpers for all server-only Sarvam AI modules.
import { env } from "../env";
import type { TelemetryEvent } from "../telemetry";

export const SARVAM_BASE = "https://api.sarvam.ai";
export const SARVAM_V2_BASE = "https://api.sarvam.ai/v2";
export const DEFAULT_TIMEOUT_MS = 25000;

export type TelemetryCallback = (event: TelemetryEvent) => Promise<void> | void;

export class SarvamError extends Error {
  status: number;
  code: string;
  requestId?: string | null;
  constructor(
    message: string,
    status = 502,
    code = "SARVAM_ERROR",
    requestId?: string | null
  ) {
    super(message);
    this.name = "SarvamError";
    this.status = status;
    this.code = code;
    this.requestId = requestId ?? null;
  }
}

export function assertSarvamApiKey(): string {
  const key = env.sarvamApiKey();
  if (!key) {
    throw new SarvamError(
      "SARVAM_API_KEY is not configured on the server.",
      503,
      "MISSING_API_KEY"
    );
  }
  return key;
}

export async function emitTelemetry(
  cb: TelemetryCallback | undefined,
  ev: TelemetryEvent
): Promise<void> {
  if (!cb) return;
  try {
    await cb(ev);
  } catch {
    // Telemetry must never disrupt core flows
  }
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new SarvamError(
        "Sarvam API timed out. Please retry.",
        504,
        "TIMEOUT"
      );
    }
    throw new SarvamError(
      "Network error while contacting Sarvam API.",
      502,
      "NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timer);
  }
}

export function safeJsonFromText(raw: string): unknown {
  const trimmed = raw.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(unfenced);
}
