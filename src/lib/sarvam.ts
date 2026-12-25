// Server-only typed client for Sarvam AI APIs.
// Verified against docs.sarvam.ai:
//   - STT:       POST https://api.sarvam.ai/speech-to-text        (saaras:v4, 30s REST limit)
//   - Chat:      POST https://api.sarvam.ai/v2/chat/completions   (sarvam-105b, OpenAI-compatible)
//   - Translate: POST https://api.sarvam.ai/translate             (mayura:v1 / sarvam-translate:v1)
//   - TTS:       POST https://api.sarvam.ai/text-to-speech        (bulbul:v4-flash, base64 audio)
//
// Beta Testers Track Instrumentation:
// Every call optionally emits privacy-safe TelemetryEvent metrics (latency_ms,
// request_id, model, http_status, fallback_used) with ZERO audio or PII.

import { env } from "./env";
import {
  BASE_WORKSHOP_KEYTERMS,
  getLangConfig,
  type LangCode,
} from "./languages";
import {
  MatchOutputSchema,
  RepairExtractionSchema,
  TrainingEvalOutputSchema,
  type MatchOutput,
  type RepairExtraction,
} from "./schemas";
import type { TelemetryEvent } from "./telemetry";

const SARVAM_BASE = "https://api.sarvam.ai";
const DEFAULT_TIMEOUT_MS = 25000;

export type TelemetryCallback = (event: TelemetryEvent) => Promise<void> | void;

export class SarvamError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 502, code = "SARVAM_ERROR") {
    super(message);
    this.name = "SarvamError";
    this.status = status;
    this.code = code;
  }
}

function assertApiKey(): string {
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

async function emit(cb: TelemetryCallback | undefined, ev: TelemetryEvent) {
  if (!cb) return;
  try {
    await cb(ev);
  } catch {
    // Telemetry must never disrupt core product behavior
  }
}

async function fetchWithTimeout(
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

function safeJsonFromText(raw: string): unknown {
  const trimmed = raw.trim();
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(unfenced);
}

// ---------------------------------------------------------------------------
// 1. Speech-to-Text — Saaras v4
// ---------------------------------------------------------------------------
export interface TranscribeResult {
  requestId: string | null;
  transcript: string;
  languageCode: string | null;
  languageProbability: number | null;
  latencyMs: number;
  model: string;
  mode: string;
  keytermsUsed: number;
  fallbackUsed: boolean;
}

export async function transcribeWithSaaras(params: {
  audioBuffer: Buffer;
  filename: string;
  mimeType: string;
  languageCode?: string; // e.g. 'ta-IN', 'hi-IN', 'en-IN', or 'unknown'
  mode?: "transcribe" | "codemix" | "translate" | "verbatim" | "translit";
  extraKeyterms?: string[];
  useKeyterms?: boolean;
  onTelemetry?: TelemetryCallback;
  telemetryCapability?: "stt" | "probe";
}): Promise<TranscribeResult> {
  const apiKey = assertApiKey();
  const model = env.sarvamSttModel();
  const mode = params.mode || "codemix";
  const langCode = params.languageCode || "unknown";
  const capability = params.telemetryCapability || "stt";
  const t0 = Date.now();

  const form = new FormData();
  const blobBytes = new Uint8Array(params.audioBuffer);
  const blob = new Blob([blobBytes], {
    type: params.mimeType || "audio/webm",
  });
  form.append("file", blob, params.filename || "recording.webm");
  form.append("model", model);
  form.append("mode", mode);
  form.append("language_code", langCode);

  const allowKeyterms =
    params.useKeyterms !== false && model.startsWith("saaras:v4");
  const terms = allowKeyterms
    ? Array.from(
        new Set(
          [...(params.extraKeyterms || []), ...BASE_WORKSHOP_KEYTERMS]
            .map((t) => t.trim())
            .filter((t) => t.length > 0 && t.length <= 64)
        )
      ).slice(0, 50)
    : [];

  if (terms.length > 0) {
    form.append("keyterms", JSON.stringify(terms));
  }

  try {
    const res = await fetchWithTimeout(`${SARVAM_BASE}/speech-to-text`, {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
      },
      body: form,
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error("[sarvam.stt] HTTP", res.status, body.slice(0, 300));
      if ((res.status === 422 || res.status === 400) && form.has("keyterms")) {
        form.delete("keyterms");
        const retry = await fetchWithTimeout(`${SARVAM_BASE}/speech-to-text`, {
          method: "POST",
          headers: { "api-subscription-key": apiKey },
          body: form,
        });
        const latencyMs = Date.now() - t0;
        if (retry.ok) {
          const data = (await retry.json()) as Record<string, unknown>;
          const requestId =
            typeof data.request_id === "string" ? data.request_id : null;
          await emit(params.onTelemetry, {
            capability,
            endpoint: "/speech-to-text",
            model,
            requestId,
            httpStatus: retry.status,
            latencyMs,
            ok: true,
            fallbackUsed: true,
            languagePair: langCode,
            meta: { mode, keyterms_dropped: true, original_status: res.status },
          });
          return {
            requestId,
            transcript:
              typeof data.transcript === "string" ? data.transcript.trim() : "",
            languageCode:
              typeof data.language_code === "string" ? data.language_code : null,
            languageProbability:
              typeof data.language_probability === "number"
                ? data.language_probability
                : null,
            latencyMs,
            model,
            mode,
            keytermsUsed: 0,
            fallbackUsed: true,
          };
        }
      }

      const latencyMs = Date.now() - t0;
      await emit(params.onTelemetry, {
        capability,
        endpoint: "/speech-to-text",
        model,
        httpStatus: res.status,
        latencyMs,
        ok: false,
        errorCode: res.status === 422 || res.status === 400 ? "BAD_AUDIO" : "STT_FAILED",
        languagePair: langCode,
        meta: { mode, keyterms_count: terms.length },
      });

      if (res.status === 422 || res.status === 400) {
        throw new SarvamError(
          "Audio format or duration could not be processed (keep under 30s).",
          422,
          "BAD_AUDIO"
        );
      }
      throw new SarvamError(
        `Speech-to-text failed (${res.status}).`,
        res.status >= 500 ? 502 : res.status,
        "STT_FAILED"
      );
    }

    const data = (await res.json()) as Record<string, unknown>;
    const latencyMs = Date.now() - t0;
    const requestId = typeof data.request_id === "string" ? data.request_id : null;
    await emit(params.onTelemetry, {
      capability,
      endpoint: "/speech-to-text",
      model,
      requestId,
      httpStatus: res.status,
      latencyMs,
      ok: true,
      languagePair:
        typeof data.language_code === "string" ? data.language_code : langCode,
      meta: {
        mode,
        keyterms_count: terms.length,
        transcript_chars:
          typeof data.transcript === "string" ? data.transcript.length : 0,
        lang_prob:
          typeof data.language_probability === "number"
            ? Number(data.language_probability.toFixed(3))
            : null,
      },
    });

    return {
      requestId,
      transcript:
        typeof data.transcript === "string" ? data.transcript.trim() : "",
      languageCode:
        typeof data.language_code === "string" ? data.language_code : null,
      languageProbability:
        typeof data.language_probability === "number"
          ? data.language_probability
          : null,
      latencyMs,
      model,
      mode,
      keytermsUsed: terms.length,
      fallbackUsed: false,
    };
  } catch (err) {
    if (!(err instanceof SarvamError)) {
      await emit(params.onTelemetry, {
        capability,
        endpoint: "/speech-to-text",
        model,
        latencyMs: Date.now() - t0,
        ok: false,
        errorCode: "UNEXPECTED",
        languagePair: langCode,
      });
    }
    throw err;
  }
}

// Beta Lab A/B probe: compares Saaras v4 `codemix + keyterms` vs plain `transcribe`
export async function compareSaarasModes(params: {
  audioBuffer: Buffer;
  filename: string;
  mimeType: string;
  languageCode: string;
  extraKeyterms?: string[];
  onTelemetry?: TelemetryCallback;
}): Promise<{
  codemixWithKeyterms: TranscribeResult;
  plainTranscribe: TranscribeResult;
}> {
  const [codemixWithKeyterms, plainTranscribe] = await Promise.all([
    transcribeWithSaaras({
      audioBuffer: params.audioBuffer,
      filename: params.filename,
      mimeType: params.mimeType,
      languageCode: params.languageCode,
      mode: "codemix",
      extraKeyterms: params.extraKeyterms,
      useKeyterms: true,
      onTelemetry: params.onTelemetry,
      telemetryCapability: "probe",
    }),
    transcribeWithSaaras({
      audioBuffer: params.audioBuffer,
      filename: params.filename,
      mimeType: params.mimeType,
      languageCode: params.languageCode,
      mode: "transcribe",
      useKeyterms: false,
      onTelemetry: params.onTelemetry,
      telemetryCapability: "probe",
    }),
  ]);
  return { codemixWithKeyterms, plainTranscribe };
}

// ---------------------------------------------------------------------------
// 2. Chat Completions — Sarvam 105B (V2 OpenAI-compatible)
// ---------------------------------------------------------------------------
async function sarvamChatJson(params: {
  system: string;
  user: string;
  temperature?: number;
  maxTokens?: number;
  capability: "extract" | "match";
  languagePair?: string;
  meta?: Record<string, string | number | boolean | null>;
  onTelemetry?: TelemetryCallback;
}): Promise<{ content: string; requestId: string | null; model: string }> {
  const apiKey = assertApiKey();
  const model = env.sarvamChatModel();
  const t0 = Date.now();
  const payload = {
    model,
    temperature: params.temperature ?? 0,
    max_tokens: params.maxTokens ?? 700,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: params.system },
      { role: "user", content: params.user },
    ],
  };

  const res = await fetchWithTimeout(`${SARVAM_BASE}/v2/chat/completions`, {
    method: "POST",
    headers: {
      "api-subscription-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const latencyMs = Date.now() - t0;
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error("[sarvam.chat] HTTP", res.status, body.slice(0, 300));
    await emit(params.onTelemetry, {
      capability: params.capability,
      endpoint: "/v2/chat/completions",
      model,
      httpStatus: res.status,
      latencyMs,
      ok: false,
      errorCode: "CHAT_FAILED",
      languagePair: params.languagePair || null,
      meta: params.meta,
    });
    throw new SarvamError(
      `Reasoning model failed (${res.status}).`,
      res.status >= 500 ? 502 : res.status,
      "CHAT_FAILED"
    );
  }

  const data = (await res.json()) as {
    id?: string;
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  const requestId =
    (typeof data.id === "string" && data.id) ||
    res.headers.get("x-request-id") ||
    null;

  if (!content || typeof content !== "string") {
    await emit(params.onTelemetry, {
      capability: params.capability,
      endpoint: "/v2/chat/completions",
      model,
      requestId,
      httpStatus: res.status,
      latencyMs,
      ok: false,
      errorCode: "EMPTY_CHAT_RESPONSE",
      languagePair: params.languagePair || null,
      meta: params.meta,
    });
    throw new SarvamError(
      "Model returned an empty response.",
      502,
      "EMPTY_CHAT_RESPONSE"
    );
  }

  await emit(params.onTelemetry, {
    capability: params.capability,
    endpoint: "/v2/chat/completions",
    model,
    requestId,
    httpStatus: res.status,
    latencyMs,
    ok: true,
    languagePair: params.languagePair || null,
    meta: { ...(params.meta || {}), output_chars: content.length },
  });

  return { content, requestId, model };
}

// ---------------------------------------------------------------------------
// 3. Structured Repair Extraction (strict JSON + zod + 1 retry)
// ---------------------------------------------------------------------------
export async function extractRepairFromTranscript(params: {
  transcript: string;
  language: string;
  machineNames: string[];
  selectedMachineName?: string | null;
  onTelemetry?: TelemetryCallback;
}): Promise<{
  extraction: RepairExtraction | null;
  retried: boolean;
  requestId: string | null;
  model: string;
  error?: string;
}> {
  const systemPrompt = [
    "You extract structured workshop repair notes into JSON.",
    "Output ONLY a single JSON object with EXACTLY these keys:",
    "- machine (string | null)",
    "- symptom (string | null)",
    "- cause (string | null)",
    "- fix (string | null)",
    "- parts (array of strings, [] if none mentioned)",
    "- downtime_minutes (integer | null — convert hours to minutes only if stated)",
    "- language (string | null)",
    "STRICT RULES:",
    "- Use null for ANY field not explicitly spoken in the transcript. NEVER invent, guess, or add extra repair steps.",
    "- Preserve the original spoken language inside symptom/cause/fix/parts.",
    `- Known workshop machines: ${params.machineNames.join(", ") || "none"}.`,
  ].join("\n");

  // NOTE (Beta finding): Passing structured prose rather than JSON.stringify()
  // avoids sarvam-105b echoing the input JSON when response_format=json_object.
  const baseUser = [
    `Selected machine hint: ${params.selectedMachineName || "none"}`,
    `Spoken language: ${params.language}`,
    `Transcript:`,
    params.transcript,
    ``,
    `Extract the repair fields as JSON now.`,
  ].join("\n");

  let lastError = "";
  let lastRequestId: string | null = null;
  const activeModel = env.sarvamChatModel();

  for (let attempt = 0; attempt < 2; attempt++) {
    const promptUser =
      attempt === 0
        ? baseUser
        : `${baseUser}\n\nPrevious output failed validation (${lastError}). Fix strictly and return valid JSON with ONLY the requested keys.`;

    try {
      const { content: raw, requestId } = await sarvamChatJson({
        system: systemPrompt,
        user: promptUser,
        temperature: 0,
        maxTokens: 600,
        capability: "extract",
        languagePair: params.language,
        meta: { attempt: attempt + 1, transcript_chars: params.transcript.length },
        onTelemetry: params.onTelemetry,
      });
      lastRequestId = requestId;
      const parsedJson = safeJsonFromText(raw);
      if (parsedJson && typeof parsedJson === "object") {
        (parsedJson as Record<string, unknown>).transcript = params.transcript;
        if (!(parsedJson as Record<string, unknown>).language) {
          (parsedJson as Record<string, unknown>).language = params.language;
        }
        for (const k of ["machine", "symptom", "cause", "fix", "downtime_minutes"]) {
          if ((parsedJson as Record<string, unknown>)[k] === undefined) {
            (parsedJson as Record<string, unknown>)[k] = null;
          }
        }
        if (!Array.isArray((parsedJson as Record<string, unknown>).parts)) {
          (parsedJson as Record<string, unknown>).parts = [];
        }
      }
      const validated = RepairExtractionSchema.safeParse(parsedJson);
      if (validated.success) {
        return {
          extraction: validated.data,
          retried: attempt > 0,
          requestId,
          model: activeModel,
        };
      }
      lastError = validated.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ");
    } catch (err) {
      if (err instanceof SarvamError && err.code === "MISSING_API_KEY") {
        throw err;
      }
      lastError = err instanceof Error ? err.message : "Invalid JSON";
    }
  }

  return {
    extraction: null,
    retried: true,
    requestId: lastRequestId,
    model: activeModel,
    error: lastError || "Could not extract structured fields.",
  };
}

// ---------------------------------------------------------------------------
// 4. Zero-Hallucination Repair Matching (approved records only, max 3)
// ---------------------------------------------------------------------------
export interface MatchCandidate {
  record_code: string;
  symptom: string | null;
  cause: string | null;
  fix: string | null;
  parts: string[];
  language: string;
  transcript: string;
}

export async function matchApprovedRepairs(params: {
  query: string;
  queryLanguage: string;
  machineName: string;
  candidates: MatchCandidate[];
  onTelemetry?: TelemetryCallback;
}): Promise<MatchOutput & { requestId: string | null; model: string }> {
  const activeModel = env.sarvamChatModel();
  if (params.candidates.length === 0) {
    return { matches: [], uncertain: true, requestId: null, model: activeModel };
  }

  const allowedIds = new Set(params.candidates.map((c) => c.record_code));

  const systemPrompt = [
    "You match a factory worker's fault report against APPROVED past repairs for the same machine.",
    "The worker query and the repair records may be in different Indian languages (Tamil, Hindi, English, or code-mixed Tanglish/Hinglish).",
    "Return ONLY a single JSON object with keys:",
    '- "query_english": short English translation of the worker fault query',
    '- "matches": array (max 3, ordered best first) of { "record_id": string, "confidence": "high" | "medium" | "low", "reason": string }',
    '- "uncertain": boolean (true ONLY if NO candidate genuinely describes a similar symptom/fault)',
    "STRICT SAFETY RULES:",
    "- First translate the worker query in query_english so you compare meanings accurately across languages.",
    "- NEVER invent repair steps or advice. Only pick record_ids from the provided list.",
    "- Only mark confidence high or medium when the symptom/fault genuinely overlaps.",
    "- If NO candidate genuinely describes the same or very similar fault, return matches: [] and uncertain: true.",
    "- Keep reason concise (max 15 words, in English).",
  ].join("\n");

  // NOTE (Beta finding): Structured prose + query_english scratchpad gives
  // accurate cross-lingual (hi-IN -> ta-IN) matching on sarvam-105b with 0 reasoning tokens.
  const candidateLines = params.candidates.map((c) => {
    const parts = c.parts.length > 0 ? c.parts.join(", ") : "none";
    return `- Record ${c.record_code} (${c.language}): Symptom: ${c.symptom || "n/a"} | Cause: ${c.cause || "n/a"} | Fix: ${c.fix || "n/a"} | Parts: ${parts}`;
  });

  const userPayload = [
    `Machine: ${params.machineName}`,
    `Worker fault query (${params.queryLanguage}): ${params.query}`,
    ``,
    `Approved repairs:`,
    ...candidateLines,
    ``,
    `Evaluate each approved repair and return JSON.`,
  ].join("\n");

  const { content: raw, requestId } = await sarvamChatJson({
    system: systemPrompt,
    user: userPayload,
    temperature: 0,
    maxTokens: 500,
    capability: "match",
    languagePair: params.queryLanguage,
    meta: { candidate_count: params.candidates.length },
    onTelemetry: params.onTelemetry,
  });

  const parsedJson = safeJsonFromText(raw);
  const validated = MatchOutputSchema.safeParse(parsedJson);
  if (!validated.success) {
    return { matches: [], uncertain: true, requestId, model: activeModel };
  }

  const safeMatches = validated.data.matches
    .filter(
      (m) =>
        allowedIds.has(m.record_id) &&
        (m.confidence === "high" || m.confidence === "medium")
    )
    .slice(0, 3);

  if (safeMatches.length === 0 || validated.data.uncertain) {
    return { matches: [], uncertain: true, requestId, model: activeModel };
  }

  return { matches: safeMatches, uncertain: false, requestId, model: activeModel };
}

// ---------------------------------------------------------------------------
// 5. Translate — Mayura v1 (colloquial) with Sarvam-Translate v1 fallback
// ---------------------------------------------------------------------------
function chunkText(text: string, maxLen: number): string[] {
  if (text.length <= maxLen) return [text];
  const chunks: string[] = [];
  let remaining = text.trim();
  while (remaining.length > 0) {
    if (remaining.length <= maxLen) {
      chunks.push(remaining);
      break;
    }
    let splitAt = remaining.lastIndexOf(".", maxLen);
    if (splitAt < maxLen * 0.4) splitAt = remaining.lastIndexOf(" ", maxLen);
    if (splitAt < maxLen * 0.4) splitAt = maxLen;
    chunks.push(remaining.slice(0, splitAt + 1).trim());
    remaining = remaining.slice(splitAt + 1).trim();
  }
  return chunks;
}

async function callTranslateEndpoint(params: {
  input: string;
  sourceLang: string;
  targetLang: string;
  model: string;
  fallbackUsed: boolean;
  onTelemetry?: TelemetryCallback;
}): Promise<string> {
  const apiKey = assertApiKey();
  const isMayura = params.model.startsWith("mayura");
  const t0 = Date.now();

  const body: Record<string, unknown> = {
    input: params.input,
    source_language_code: params.sourceLang,
    target_language_code: params.targetLang,
    model: params.model,
    mode: isMayura ? "modern-colloquial" : "formal",
  };

  const res = await fetchWithTimeout(`${SARVAM_BASE}/translate`, {
    method: "POST",
    headers: {
      "api-subscription-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const latencyMs = Date.now() - t0;
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    await emit(params.onTelemetry, {
      capability: "translate",
      endpoint: "/translate",
      model: params.model,
      httpStatus: res.status,
      latencyMs,
      ok: false,
      fallbackUsed: params.fallbackUsed,
      errorCode: `HTTP_${res.status}`,
      languagePair: `${params.sourceLang}->${params.targetLang}`,
      meta: { input_chars: params.input.length },
    });
    throw new SarvamError(
      `Translate (${params.model}) failed: ${res.status} ${errText.slice(0, 140)}`,
      res.status >= 500 ? 502 : res.status,
      "TRANSLATE_FAILED"
    );
  }

  const data = (await res.json()) as {
    request_id?: string;
    translated_text?: string;
  };
  if (!data.translated_text) {
    await emit(params.onTelemetry, {
      capability: "translate",
      endpoint: "/translate",
      model: params.model,
      requestId: data.request_id || null,
      httpStatus: res.status,
      latencyMs,
      ok: false,
      fallbackUsed: params.fallbackUsed,
      errorCode: "EMPTY_TRANSLATION",
      languagePair: `${params.sourceLang}->${params.targetLang}`,
    });
    throw new SarvamError(
      "Translate API returned empty text.",
      502,
      "EMPTY_TRANSLATION"
    );
  }

  await emit(params.onTelemetry, {
    capability: "translate",
    endpoint: "/translate",
    model: params.model,
    requestId: data.request_id || null,
    httpStatus: res.status,
    latencyMs,
    ok: true,
    fallbackUsed: params.fallbackUsed,
    languagePair: `${params.sourceLang}->${params.targetLang}`,
    meta: { input_chars: params.input.length },
  });

  return data.translated_text;
}

export async function translateText(params: {
  text: string;
  sourceLang: string;
  targetLang: string;
  onTelemetry?: TelemetryCallback;
}): Promise<string> {
  const clean = params.text.trim();
  if (!clean) return "";
  if (params.sourceLang === params.targetLang) return clean;

  const primary = env.sarvamTranslateModel();
  const fallback = env.sarvamTranslateFallbackModel();
  const maxChunk = primary.startsWith("mayura") ? 950 : 1900;
  const chunks = chunkText(clean, maxChunk);

  const out: string[] = [];
  for (const chunk of chunks) {
    try {
      const translated = await callTranslateEndpoint({
        input: chunk,
        sourceLang: params.sourceLang,
        targetLang: params.targetLang,
        model: primary,
        fallbackUsed: false,
        onTelemetry: params.onTelemetry,
      });
      out.push(translated);
    } catch (primaryErr) {
      console.warn(
        "[sarvam.translate] Primary failed, trying fallback:",
        primaryErr instanceof Error ? primaryErr.message : primaryErr
      );
      try {
        const translated = await callTranslateEndpoint({
          input: chunk,
          sourceLang: params.sourceLang,
          targetLang: params.targetLang,
          model: fallback,
          fallbackUsed: true,
          onTelemetry: params.onTelemetry,
        });
        out.push(translated);
      } catch {
        if (params.sourceLang !== "en-IN" && params.targetLang !== "en-IN") {
          const en = await callTranslateEndpoint({
            input: chunk,
            sourceLang: params.sourceLang,
            targetLang: "en-IN",
            model: fallback,
            fallbackUsed: true,
            onTelemetry: params.onTelemetry,
          });
          const target = await callTranslateEndpoint({
            input: en,
            sourceLang: "en-IN",
            targetLang: params.targetLang,
            model: fallback,
            fallbackUsed: true,
            onTelemetry: params.onTelemetry,
          });
          out.push(target);
        } else {
          throw primaryErr;
        }
      }
    }
  }

  return out.join(" ").trim();
}

// ---------------------------------------------------------------------------
// 6. Text-to-Speech — Bulbul v4 Flash (fallback to Bulbul v3 if speaker error)
// ---------------------------------------------------------------------------
export async function synthesizeWithBulbul(params: {
  text: string;
  targetLang: LangCode;
  onTelemetry?: TelemetryCallback;
}): Promise<{
  audioBuffer: Buffer;
  mimeType: string;
  extension: string;
  model: string;
  speaker: string;
  requestId: string | null;
}> {
  const apiKey = assertApiKey();
  const langCfg = getLangConfig(params.targetLang);
  const safeText = params.text.trim().slice(0, 2400);
  if (!safeText) {
    throw new SarvamError("No text provided for speech synthesis.", 400, "EMPTY_TTS");
  }

  const attemptSynthesize = async (
    model: string,
    speaker: string,
    fallbackUsed: boolean
  ) => {
    const t0 = Date.now();
    const res = await fetchWithTimeout(`${SARVAM_BASE}/text-to-speech`, {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: safeText,
        language_code: params.targetLang,
        model,
        speaker,
        output_audio_codec: "mp3",
        speech_sample_rate: 24000,
      }),
    });

    const latencyMs = Date.now() - t0;
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      await emit(params.onTelemetry, {
        capability: "tts",
        endpoint: "/text-to-speech",
        model,
        httpStatus: res.status,
        latencyMs,
        ok: false,
        fallbackUsed,
        errorCode: `HTTP_${res.status}`,
        languagePair: params.targetLang,
        meta: { speaker, chars: safeText.length },
      });
      throw new SarvamError(
        `TTS (${model}/${speaker}) failed: ${res.status} ${body.slice(0, 200)}`,
        res.status,
        "TTS_FAILED"
      );
    }

    const data = (await res.json()) as {
      request_id?: string;
      audios?: string[];
    };
    const b64 = data.audios?.[0];
    if (!b64) {
      await emit(params.onTelemetry, {
        capability: "tts",
        endpoint: "/text-to-speech",
        model,
        requestId: data.request_id || null,
        httpStatus: res.status,
        latencyMs,
        ok: false,
        fallbackUsed,
        errorCode: "EMPTY_TTS_AUDIO",
        languagePair: params.targetLang,
        meta: { speaker },
      });
      throw new SarvamError("TTS returned no audio data.", 502, "EMPTY_TTS_AUDIO");
    }

    await emit(params.onTelemetry, {
      capability: "tts",
      endpoint: "/text-to-speech",
      model,
      requestId: data.request_id || null,
      httpStatus: res.status,
      latencyMs,
      ok: true,
      fallbackUsed,
      languagePair: params.targetLang,
      meta: { speaker, chars: safeText.length },
    });

    return {
      audioBuffer: Buffer.from(b64, "base64"),
      mimeType: "audio/mpeg",
      extension: "mp3",
      model,
      speaker,
      requestId: data.request_id || null,
    };
  };

  const model = env.sarvamTtsModel();
  try {
    return await attemptSynthesize(model, langCfg.defaultTtsSpeaker, false);
  } catch (err) {
    console.warn(
      "[sarvam.tts] Primary speaker failed, trying bulbul:v3/shubh:",
      err instanceof Error ? err.message : err
    );
    return await attemptSynthesize("bulbul:v3", "shubh", true);
  }
}

// ---------------------------------------------------------------------------
// 7. Training Mode Evaluator — Sarvam 105B (strictly grounded in 1 repair)
// ---------------------------------------------------------------------------
export async function evaluateTrainingAnswer(params: {
  machineName: string;
  symptom: string | null;
  cause: string | null;
  fix: string | null;
  parts: string[];
  workerAnswer: string;
  language: string;
  onTelemetry?: TelemetryCallback;
}): Promise<{
  score: number;
  safety_mentioned: boolean;
  matched_points: string[];
  missed_points: string[];
  coach_feedback: string;
  requestId: string | null;
}> {
  const systemPrompt = [
    "You are Aasaan's workshop training coach.",
    "Evaluate what a new worker said they would check FIRST for a past approved fault.",
    "Compare ONLY against the provided approved technician record. NEVER invent new repair steps.",
    "Always reward mentioning power isolation / safety lockout first.",
    "Return ONLY a single JSON object with keys:",
    "- score (integer 0 to 100)",
    "- safety_mentioned (boolean — true if worker mentioned power off / isolate power / lockout / pressure release)",
    "- matched_points (array of up to 4 short strings the worker got right)",
    "- missed_points (array of up to 4 short strings from the approved record they missed)",
    "- coach_feedback (short encouraging feedback in English, max 2 sentences, referencing only the approved record)",
  ].join("\n");

  const userPrompt = [
    `Machine: ${params.machineName}`,
    `Approved symptom: ${params.symptom || "n/a"}`,
    `Approved cause: ${params.cause || "n/a"}`,
    `Approved fix: ${params.fix || "n/a"}`,
    `Approved parts: ${params.parts.join(", ") || "none"}`,
    ``,
    `Trainee answer (${params.language}):`,
    params.workerAnswer,
    ``,
    `Evaluate the trainee answer against the approved record and return JSON now.`,
  ].join("\n");

  const { content, requestId } = await sarvamChatJson({
    system: systemPrompt,
    user: userPrompt,
    temperature: 0,
    maxTokens: 450,
    capability: "match",
    languagePair: params.language,
    meta: { feature: "training_eval" },
    onTelemetry: params.onTelemetry,
  });

  const parsedJson = safeJsonFromText(content);
  const validated = TrainingEvalOutputSchema.safeParse(parsedJson);
  if (!validated.success) {
    return {
      score: 50,
      safety_mentioned: /power|off|isolate|electric|बिजली|மின்சாரம்/i.test(
        params.workerAnswer
      ),
      matched_points: [],
      missed_points: ["Compare your steps with the approved technician fix below."],
      coach_feedback:
        "Good attempt. Review the approved steps below and always isolate power before inspecting.",
      requestId,
    };
  }
  return { ...validated.data, requestId };
}
