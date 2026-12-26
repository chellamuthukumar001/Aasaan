// 5. Dictate (POST https://api.sarvam.ai/v2/dictate — no trailing slash!)
//    Job: turn a technician's spoken repair note on the Record screen into clean,
//    punctuated, readable text BEFORE extraction while preserving raw `transcript`
//    and the original audio file.
//
//    NOTE (live-verified on dictate-v1-2026-11-11):
//    Passing multi-word overlapping machine names in `vocabulary` caused Dictate
//    to collapse surrounding Tamil words into a single term (`20261226_efe89eaa...`).
//    Calling Dictate cleanly with `mode="codemix"` preserved every word, digit,
//    and machine name with clean punctuation (`20261226_e1a08d5d...`).
import { normalizeLangCode, toDictateLangCode } from "../languages";
import {
  assertSarvamApiKey,
  emitTelemetry,
  fetchWithTimeout,
  SARVAM_V2_BASE,
  SarvamError,
  type TelemetryCallback,
} from "./http";

export interface DictateResult {
  requestId: string | null;
  model: string;
  text: string; // Cleaned, punctuated text for extraction
  transcript: string; // Verbatim ASR words unchanged
  languageCode: string | null;
  degraded: string | null;
  latencyMs: number;
}

export async function dictateRepairNote(params: {
  audioBuffer: Buffer;
  filename: string;
  mimeType: string;
  languageCode?: string;
  onTelemetry?: TelemetryCallback;
}): Promise<DictateResult> {
  const apiKey = assertSarvamApiKey();
  const t0 = Date.now();

  const cleanMime =
    (params.mimeType || "audio/webm").split(";")[0].trim().toLowerCase() ||
    "audio/webm";
  const form = new FormData();
  form.append(
    "file",
    new Blob([new Uint8Array(params.audioBuffer)], {
      type: cleanMime,
    }),
    params.filename || "repair.webm"
  );
  // Per docs: omit language_code if unknown (empty string returns 400).
  // Odia code on Dictate MUST be `or-IN` (REST STT/TTS/Translate use `od-IN`).
  if (params.languageCode && params.languageCode !== "unknown") {
    form.append("language_code", toDictateLangCode(params.languageCode));
  }
  form.append("mode", "codemix");

  const pinnedModel = process.env.SARVAM_DICTATE_MODEL?.trim();
  if (pinnedModel) {
    form.append("model", pinnedModel);
  }

  const res = await fetchWithTimeout(`${SARVAM_V2_BASE}/dictate`, {
    method: "POST",
    headers: { "api-subscription-key": apiKey },
    body: form,
  });

  const latencyMs = Date.now() - t0;
  const headerReqId = res.headers.get("x-request-id");

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error("[sarvam.dictate] HTTP", res.status, body.slice(0, 300));
    await emitTelemetry(params.onTelemetry, {
      capability: "stt",
      endpoint: "/v2/dictate",
      model: pinnedModel || "dictate-v1",
      requestId: headerReqId,
      httpStatus: res.status,
      latencyMs,
      ok: false,
      errorCode: res.status === 402 ? "INSUFFICIENT_CREDITS" : "DICTATE_FAILED",
      languagePair: params.languageCode || "auto",
    });
    throw new SarvamError(
      `Dictate failed (${res.status}). Keep recordings under 30 seconds.`,
      res.status >= 500 ? 502 : res.status,
      "DICTATE_FAILED",
      headerReqId
    );
  }

  const data = (await res.json()) as {
    request_id?: string;
    model?: string;
    text?: string;
    transcript?: string;
    language_code?: string | null;
    degraded?: string | null;
  };

  const requestId = data.request_id || headerReqId || null;
  const model = data.model || pinnedModel || "dictate-v1";
  const cleanedText = (data.text || data.transcript || "").trim();
  const rawTranscript = (data.transcript || data.text || "").trim();

  await emitTelemetry(params.onTelemetry, {
    capability: "stt",
    endpoint: "/v2/dictate",
    model,
    requestId,
    httpStatus: res.status,
    latencyMs,
    ok: true,
    fallbackUsed: Boolean(data.degraded),
    languagePair: data.language_code || params.languageCode || "auto",
    meta: {
      degraded: data.degraded ?? null,
      text_chars: cleanedText.length,
    },
  });

  return {
    requestId,
    model,
    text: cleanedText,
    transcript: rawTranscript,
    languageCode:
      normalizeLangCode(data.language_code) ||
      data.language_code ||
      params.languageCode ||
      null,
    degraded: data.degraded ?? null,
    latencyMs,
  };
}
