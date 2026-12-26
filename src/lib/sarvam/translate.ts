// 6. Mayura (mayura:v1) & Sarvam Translate (sarvam-translate:v1)
//    Endpoint: POST https://api.sarvam.ai/translate
//    Job: translate approved repair records between Tamil and Hindi while
//    PROTECTING machine names, part numbers (e.g. 6205, SKF-6205-2RS), and
//    measurements (e.g. 45 min, 12 mm, 24V, 1800 RPM, ISO 46).
import { env } from "../env";
import { getLangConfig, normalizeLangCode } from "../languages";
import {
  assertSarvamApiKey,
  emitTelemetry,
  fetchWithTimeout,
  SARVAM_BASE,
  SarvamError,
  type TelemetryCallback,
} from "./http";

/**
 * Temporarily swaps machine names, SKU/part codes, and measurements with
 * opaque tokens before translation, then restores them verbatim afterward.
 */
function protectTechnicalTokens(
  text: string,
  extraProtected: string[]
): { masked: string; tokens: Map<string, string> } {
  const tokens = new Map<string, string>();
  let idx = 0;
  const stash = (value: string) => {
    const key = `__AASAAN_TK_${idx++}__`;
    tokens.set(key, value);
    return key;
  };

  let masked = text;

  // 1. Exact machine names & known part codes (longest first to avoid partial hits)
  const exactList = Array.from(
    new Set(extraProtected.map((s) => s.trim()).filter((s) => s.length >= 2))
  ).sort((a, b) => b.length - a.length);

  for (const term of exactList) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(escaped, "gi");
    masked = masked.replace(re, (m) => stash(m));
  }

  // 2. Part numbers / SKUs (e.g. SKF-6205-2RS, ISO 46, MCB, VFD, CNC) & measurements (45 min, 12mm, 24V, 1500 RPM, 3.5 bar)
  const techPattern =
    /\b(?:[A-Z]{2,}-[A-Z0-9-]+|\d+(?:\.\d+)?\s?(?:mm|cm|m|kg|g|ml|l|L|V|A|W|kW|Hz|RPM|rpm|bar|psi|°C|C|min|mins|hr|hrs)|ISO\s?\d+|6\d{3}|[A-Z]{2,4}-\d+)\b/g;
  masked = masked.replace(techPattern, (m) => stash(m));

  return { masked, tokens };
}

function restoreTechnicalTokens(
  translated: string,
  tokens: Map<string, string>
): string {
  let out = translated;
  for (const [key, val] of tokens.entries()) {
    const flexible = key.replace(/_/g, "\\s?_\\s?");
    out = out.replace(new RegExp(`\`?\\s*${flexible}\\s*\`?`, "gi"), ` ${val} `);
  }
  return out
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.;:!?।])/g, "$1")
    .trim();
}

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
  const apiKey = assertSarvamApiKey();
  const isMayura = params.model.startsWith("mayura");
  const t0 = Date.now();

  const res = await fetchWithTimeout(`${SARVAM_BASE}/translate`, {
    method: "POST",
    headers: {
      "api-subscription-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      input: params.input,
      source_language_code: params.sourceLang,
      target_language_code: params.targetLang,
      model: params.model,
      mode: isMayura ? "modern-colloquial" : "formal",
    }),
  });

  const latencyMs = Date.now() - t0;
  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    await emitTelemetry(params.onTelemetry, {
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
    throw new SarvamError(
      "Translate API returned empty text.",
      502,
      "EMPTY_TRANSLATION"
    );
  }

  await emitTelemetry(params.onTelemetry, {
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
  preserveTerms?: string[];
  onTelemetry?: TelemetryCallback;
}): Promise<string> {
  const clean = params.text.trim();
  if (!clean) return "";
  if (params.sourceLang === params.targetLang) return clean;

  const { masked, tokens } = protectTechnicalTokens(
    clean,
    params.preserveTerms || []
  );

  // If the entire string consists solely of protected technical tokens (e.g. SKU/part lists),
  // skip the MT round-trip so placeholders are never mangled or wrapped in backticks.
  const withoutTokens = masked
    .replace(/__AASAAN_TK_\d+__/g, "")
    .replace(/[\s,.;:!?()\-/#]+/g, "");
  if (tokens.size > 0 && withoutTokens.length === 0) {
    return clean;
  }

  const srcNorm = normalizeLangCode(params.sourceLang);
  const tgtNorm = normalizeLangCode(params.targetLang);
  const canUseMayura =
    (!srcNorm || getLangConfig(srcNorm).supportsMayura) &&
    (!tgtNorm || getLangConfig(tgtNorm).supportsMayura);

  const fallback = env.sarvamTranslateFallbackModel();
  // Route directly to sarvam-translate:v1 for the 12 scheduled languages outside Mayura's 11 core set.
  const primary = canUseMayura ? env.sarvamTranslateModel() : fallback;
  const maxChunk = primary.startsWith("mayura") ? 950 : 1900;
  const chunks = chunkText(masked, maxChunk);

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

  return restoreTechnicalTokens(out.join(" ").trim(), tokens);
}
