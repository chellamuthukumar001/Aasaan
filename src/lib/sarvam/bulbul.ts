// 7. Bulbul v4 Flash (POST https://api.sarvam.ai/text-to-speech)
//    Job: read the translated answer AND safety warning aloud (fallback: bulbul:v3/shubh).
import { env } from "../env";
import { getLangConfig, type LangCode } from "../languages";
import {
  assertSarvamApiKey,
  emitTelemetry,
  fetchWithTimeout,
  SARVAM_BASE,
  SarvamError,
  type TelemetryCallback,
} from "./http";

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
  const apiKey = assertSarvamApiKey();
  const langCfg = getLangConfig(params.targetLang);
  if (!langCfg.supportsTts) {
    throw new SarvamError(
      `Voice playback is not yet supported on Bulbul for ${langCfg.label}. Read the translated text below instead.`,
      400,
      "TTS_LANG_UNSUPPORTED"
    );
  }
  const safeText = params.text.trim().slice(0, 2400);
  if (!safeText) {
    throw new SarvamError(
      "No text provided for speech synthesis.",
      400,
      "EMPTY_TTS"
    );
  }

  const attempt = async (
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
      await emitTelemetry(params.onTelemetry, {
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
      throw new SarvamError(
        "TTS returned no audio data.",
        502,
        "EMPTY_TTS_AUDIO"
      );
    }

    await emitTelemetry(params.onTelemetry, {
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
    return await attempt(model, langCfg.defaultTtsSpeaker, false);
  } catch (err) {
    console.warn(
      "[sarvam.bulbul] Primary speaker failed, trying bulbul:v3/shubh:",
      err instanceof Error ? err.message : err
    );
    return await attempt("bulbul:v3", "shubh", true);
  }
}
