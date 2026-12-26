// 1. Token Factory — routes ALL LLM chat completion calls through https://api.sarvam.ai/v2
import { env } from "../env";
import {
  assertSarvamApiKey,
  emitTelemetry,
  fetchWithTimeout,
  SARVAM_V2_BASE,
  SarvamError,
  type TelemetryCallback,
} from "./http";

export interface TokenFactoryChatResult {
  content: string;
  requestId: string | null;
  model: string;
  latencyMs: number;
}

export async function callTokenFactoryChatJson(params: {
  system: string;
  user: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  capability: "extract" | "match";
  languagePair?: string;
  meta?: Record<string, string | number | boolean | null>;
  onTelemetry?: TelemetryCallback;
}): Promise<TokenFactoryChatResult> {
  const apiKey = assertSarvamApiKey();
  const model = params.model || env.sarvamChatModel();
  const endpointUrl = `${SARVAM_V2_BASE}/chat/completions`;
  const t0 = Date.now();

  const res = await fetchWithTimeout(endpointUrl, {
    method: "POST",
    headers: {
      "api-subscription-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: params.temperature ?? 0,
      max_tokens: params.maxTokens ?? 700,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: params.system },
        { role: "user", content: params.user },
      ],
    }),
  });

  const latencyMs = Date.now() - t0;
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error("[sarvam.token-factory] HTTP", res.status, body.slice(0, 300));
    await emitTelemetry(params.onTelemetry, {
      capability: params.capability,
      endpoint: "/v2/chat/completions",
      model,
      httpStatus: res.status,
      latencyMs,
      ok: false,
      errorCode: res.status === 402 ? "INSUFFICIENT_CREDITS" : "CHAT_FAILED",
      languagePair: params.languagePair || null,
      meta: params.meta,
    });
    throw new SarvamError(
      `Token Factory chat failed (${res.status}).`,
      res.status >= 500 ? 502 : res.status,
      res.status === 402 ? "INSUFFICIENT_CREDITS" : "CHAT_FAILED"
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
    await emitTelemetry(params.onTelemetry, {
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
      "EMPTY_CHAT_RESPONSE",
      requestId
    );
  }

  await emitTelemetry(params.onTelemetry, {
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

  return { content, requestId, model, latencyMs };
}
