// 4. Saaras v4 (POST https://api.sarvam.ai/speech-to-text)
//    Job: transcribe worker fault descriptions on the Ask screen (and A/B probe in Beta Lab).
import { env } from "../env";
import { BASE_WORKSHOP_KEYTERMS } from "../languages";
import {
  assertSarvamApiKey,
  emitTelemetry,
  fetchWithTimeout,
  SARVAM_BASE,
  SarvamError,
  type TelemetryCallback,
} from "./http";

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
  languageCode?: string;
  mode?: "transcribe" | "codemix" | "translate" | "verbatim" | "translit";
  extraKeyterms?: string[];
  useKeyterms?: boolean;
  onTelemetry?: TelemetryCallback;
  telemetryCapability?: "stt" | "probe";
}): Promise<TranscribeResult> {
  const apiKey = assertSarvamApiKey();
  const model = env.sarvamSttModel();
  const mode = params.mode || "codemix";
  const langCode = params.languageCode || "unknown";
  const capability = params.telemetryCapability || "stt";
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
    params.filename || "recording.webm"
  );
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
      headers: { "api-subscription-key": apiKey },
      body: form,
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      console.error("[sarvam.saaras] HTTP", res.status, body.slice(0, 300));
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
          await emitTelemetry(params.onTelemetry, {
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

      await emitTelemetry(params.onTelemetry, {
        capability,
        endpoint: "/speech-to-text",
        model,
        httpStatus: res.status,
        latencyMs: Date.now() - t0,
        ok: false,
        errorCode:
          res.status === 422 || res.status === 400 ? "BAD_AUDIO" : "STT_FAILED",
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
    await emitTelemetry(params.onTelemetry, {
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
      await emitTelemetry(params.onTelemetry, {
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
