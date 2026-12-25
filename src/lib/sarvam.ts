// Server-only typed client for Sarvam AI APIs.
// Verified against docs.sarvam.ai:
//   - STT:       POST https://api.sarvam.ai/speech-to-text        (saaras:v4, 30s REST limit)
//   - Chat:      POST https://api.sarvam.ai/v2/chat/completions   (sarvam-105b, OpenAI-compatible)
//   - Translate: POST https://api.sarvam.ai/translate             (mayura:v1 / sarvam-translate:v1)
//   - TTS:       POST https://api.sarvam.ai/text-to-speech        (bulbul:v4-flash, base64 audio)

import { env } from "./env";
import {
  BASE_WORKSHOP_KEYTERMS,
  getLangConfig,
  type LangCode,
} from "./languages";
import {
  MatchOutputSchema,
  RepairExtractionSchema,
  type MatchOutput,
  type RepairExtraction,
} from "./schemas";

const SARVAM_BASE = "https://api.sarvam.ai";
const DEFAULT_TIMEOUT_MS = 25000;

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
  // Strip optional ```json fences just in case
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
}

export async function transcribeWithSaaras(params: {
  audioBuffer: Buffer;
  filename: string;
  mimeType: string;
  languageCode?: string; // e.g. 'ta-IN', 'hi-IN', 'en-IN', or 'unknown'
  mode?: "transcribe" | "codemix" | "translate" | "verbatim" | "translit";
  extraKeyterms?: string[];
}): Promise<TranscribeResult> {
  const apiKey = assertApiKey();

  const form = new FormData();
  const blobBytes = new Uint8Array(params.audioBuffer);
  const blob = new Blob([blobBytes], {
    type: params.mimeType || "audio/webm",
  });
  form.append("file", blob, params.filename || "recording.webm");
  form.append("model", env.sarvamSttModel());
  form.append("mode", params.mode || "codemix");
  form.append("language_code", params.languageCode || "unknown");

  // Merge machine names + shop-floor vocabulary (max 50 terms, <= 64 chars each)
  const terms = Array.from(
    new Set(
      [...(params.extraKeyterms || []), ...BASE_WORKSHOP_KEYTERMS]
        .map((t) => t.trim())
        .filter((t) => t.length > 0 && t.length <= 64)
    )
  ).slice(0, 50);

  if (terms.length > 0 && env.sarvamSttModel().startsWith("saaras:v4")) {
    form.append("keyterms", JSON.stringify(terms));
  }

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
    if (res.status === 422 || res.status === 400) {
      // Retry once without keyterms in case format/field rejected
      if (form.has("keyterms")) {
        form.delete("keyterms");
        const retry = await fetchWithTimeout(`${SARVAM_BASE}/speech-to-text`, {
          method: "POST",
          headers: { "api-subscription-key": apiKey },
          body: form,
        });
        if (retry.ok) {
          const data = (await retry.json()) as Record<string, unknown>;
          return {
            requestId:
              typeof data.request_id === "string" ? data.request_id : null,
            transcript:
              typeof data.transcript === "string" ? data.transcript.trim() : "",
            languageCode:
              typeof data.language_code === "string" ? data.language_code : null,
            languageProbability:
              typeof data.language_probability === "number"
                ? data.language_probability
                : null,
          };
        }
      }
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
  return {
    requestId: typeof data.request_id === "string" ? data.request_id : null,
    transcript:
      typeof data.transcript === "string" ? data.transcript.trim() : "",
    languageCode:
      typeof data.language_code === "string" ? data.language_code : null,
    languageProbability:
      typeof data.language_probability === "number"
        ? data.language_probability
        : null,
  };
}

// ---------------------------------------------------------------------------
// 2. Chat Completions — Sarvam 105B (V2 OpenAI-compatible)
// ---------------------------------------------------------------------------
async function sarvamChatJson(params: {
  system: string;
  user: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<string> {
  const apiKey = assertApiKey();
  const payload = {
    model: env.sarvamChatModel(),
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

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error("[sarvam.chat] HTTP", res.status, body.slice(0, 300));
    throw new SarvamError(
      `Reasoning model failed (${res.status}).`,
      res.status >= 500 ? 502 : res.status,
      "CHAT_FAILED"
    );
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content || typeof content !== "string") {
    throw new SarvamError(
      "Model returned an empty response.",
      502,
      "EMPTY_CHAT_RESPONSE"
    );
  }
  return content;
}

// ---------------------------------------------------------------------------
// 3. Structured Repair Extraction (strict JSON + zod + 1 retry)
// ---------------------------------------------------------------------------
export async function extractRepairFromTranscript(params: {
  transcript: string;
  language: string;
  machineNames: string[];
  selectedMachineName?: string | null;
}): Promise<{
  extraction: RepairExtraction | null;
  retried: boolean;
  error?: string;
}> {
  const systemPrompt = [
    "You extract structured workshop repair notes from a technician's spoken transcript (Tamil, Hindi, English, or code-mixed Tanglish/Hinglish).",
    "Return ONLY a single valid JSON object with EXACTLY these keys:",
    "{",
    '  "machine": string | null,',
    '  "symptom": string | null,',
    '  "cause": string | null,',
    '  "fix": string | null,',
    '  "parts": string[],',
    '  "downtime_minutes": number | null,',
    '  "language": string | null,',
    '  "transcript": string',
    "}",
    "STRICT RULES:",
    "- Use null for ANY field not clearly mentioned in the transcript. NEVER invent, guess, or add extra repair steps.",
    "- If no parts are mentioned, return parts: [].",
    "- Preserve the original transcript language inside symptom/cause/fix/parts (or clear short phrases as spoken).",
    "- downtime_minutes must be an integer number of minutes (convert hours to minutes if explicitly stated), else null.",
    "- Keep transcript exactly equal to the provided transcript.",
    `- Known workshop machines: ${params.machineNames.join(", ") || "none"}.`,
  ].join("\n");

  const baseUser = JSON.stringify({
    selected_machine_hint: params.selectedMachineName || null,
    detected_language: params.language,
    transcript: params.transcript,
  });

  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const promptUser =
      attempt === 0
        ? baseUser
        : `${baseUser}\n\nPrevious output failed validation (${lastError}). Fix strictly and return valid JSON with ONLY the requested keys.`;

    try {
      const raw = await sarvamChatJson({
        system: systemPrompt,
        user: promptUser,
        temperature: 0,
        maxTokens: 600,
      });
      const parsedJson = safeJsonFromText(raw);
      // Force verbatim transcript so the LLM cannot alter what the technician said
      if (parsedJson && typeof parsedJson === "object") {
        (parsedJson as Record<string, unknown>).transcript = params.transcript;
        if (!(parsedJson as Record<string, unknown>).language) {
          (parsedJson as Record<string, unknown>).language = params.language;
        }
        // Normalize undefined to null safely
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
        return { extraction: validated.data, retried: attempt > 0 };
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
}): Promise<MatchOutput> {
  if (params.candidates.length === 0) {
    return { matches: [], uncertain: true };
  }

  const allowedIds = new Set(params.candidates.map((c) => c.record_code));

  const systemPrompt = [
    "You are Aasaan's strict workshop fault matcher.",
    "Your job is ONLY to match a worker's fault description against the provided APPROVED past repair records for the SAME machine.",
    "The query and records may be in different Indian languages (e.g., Hindi query matching a Tamil record).",
    "Return ONLY valid JSON with EXACTLY this shape:",
    '{ "matches": [{ "record_id": string, "confidence": "high" | "medium" | "low", "reason": string }], "uncertain": boolean }',
    "STRICT SAFETY RULES:",
    "- NEVER invent repair steps or advice. You are ONLY selecting record_ids from the provided list.",
    "- Return AT MOST 3 matches, ordered best first.",
    "- Every record_id MUST exactly match a record_code from the provided candidates.",
    "- If NO candidate genuinely describes the same or very similar fault, return { \"matches\": [], \"uncertain\": true }.",
    "- Only mark confidence \"high\" or \"medium\" if symptom/fault truly overlaps. Do NOT guess on unrelated issues.",
    "- Keep reason concise (max 15 words, in English).",
  ].join("\n");

  const userPayload = JSON.stringify({
    machine: params.machineName,
    query_language: params.queryLanguage,
    worker_fault_query: params.query,
    approved_repairs: params.candidates.map((c) => ({
      record_code: c.record_code,
      language: c.language,
      symptom: c.symptom,
      cause: c.cause,
      fix: c.fix,
      parts: c.parts,
      transcript: c.transcript.slice(0, 400),
    })),
  });

  const raw = await sarvamChatJson({
    system: systemPrompt,
    user: userPayload,
    temperature: 0,
    maxTokens: 500,
  });

  const parsedJson = safeJsonFromText(raw);
  const validated = MatchOutputSchema.safeParse(parsedJson);
  if (!validated.success) {
    return { matches: [], uncertain: true };
  }

  // Server-side guard: drop any hallucinated IDs or low-confidence guesses
  const safeMatches = validated.data.matches
    .filter(
      (m) =>
        allowedIds.has(m.record_id) &&
        (m.confidence === "high" || m.confidence === "medium")
    )
    .slice(0, 3);

  if (safeMatches.length === 0 || validated.data.uncertain) {
    return { matches: [], uncertain: true };
  }

  return { matches: safeMatches, uncertain: false };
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
}): Promise<string> {
  const apiKey = assertApiKey();
  const isMayura = params.model.startsWith("mayura");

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

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new SarvamError(
      `Translate (${params.model}) failed: ${res.status} ${errText.slice(0, 140)}`,
      res.status >= 500 ? 502 : res.status,
      "TRANSLATE_FAILED"
    );
  }

  const data = (await res.json()) as { translated_text?: string };
  if (!data.translated_text) {
    throw new SarvamError(
      "Translate API returned empty text.",
      502,
      "EMPTY_TRANSLATION"
    );
  }
  return data.translated_text;
}

export async function translateText(params: {
  text: string;
  sourceLang: string;
  targetLang: string;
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
        });
        out.push(translated);
      } catch {
        // Safe pivot through English if direct pair (e.g. ta-IN -> hi-IN) fails
        if (params.sourceLang !== "en-IN" && params.targetLang !== "en-IN") {
          const en = await callTranslateEndpoint({
            input: chunk,
            sourceLang: params.sourceLang,
            targetLang: "en-IN",
            model: fallback,
          });
          const target = await callTranslateEndpoint({
            input: en,
            sourceLang: "en-IN",
            targetLang: params.targetLang,
            model: fallback,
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
}): Promise<{ audioBuffer: Buffer; mimeType: string; extension: string }> {
  const apiKey = assertApiKey();
  const langCfg = getLangConfig(params.targetLang);
  // REST limit is 2500 characters; trim cleanly
  const safeText = params.text.trim().slice(0, 2400);
  if (!safeText) {
    throw new SarvamError("No text provided for speech synthesis.", 400, "EMPTY_TTS");
  }

  const attemptSynthesize = async (model: string, speaker: string) => {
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

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new SarvamError(
        `TTS (${model}/${speaker}) failed: ${res.status} ${body.slice(0, 200)}`,
        res.status,
        "TTS_FAILED"
      );
    }

    const data = (await res.json()) as { audios?: string[] };
    const b64 = data.audios?.[0];
    if (!b64) {
      throw new SarvamError("TTS returned no audio data.", 502, "EMPTY_TTS_AUDIO");
    }
    return {
      audioBuffer: Buffer.from(b64, "base64"),
      mimeType: "audio/mpeg",
      extension: "mp3",
    };
  };

  const model = env.sarvamTtsModel();
  try {
    return await attemptSynthesize(model, langCfg.defaultTtsSpeaker);
  } catch (err) {
    console.warn(
      "[sarvam.tts] Primary speaker failed, trying bulbul:v3/shubh:",
      err instanceof Error ? err.message : err
    );
    return await attemptSynthesize("bulbul:v3", "shubh");
  }
}
