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

export interface TokenFactoryModelInfo {
  id: string;
  displayName: string;
  type: "chat" | "decision" | "embedding" | string;
  ownedBy: string;
  access: string;
  accessLabel: string;
  contextLength: number;
  supportsImageInput: boolean;
  pricingInputInr: number | null;
  pricingOutputInr: number | null;
  description: string;
}

let cachedModels: { expiresAt: number; items: TokenFactoryModelInfo[] } | null =
  null;

export async function listTokenFactoryModels(): Promise<
  TokenFactoryModelInfo[]
> {
  if (cachedModels && Date.now() < cachedModels.expiresAt) {
    return cachedModels.items;
  }

  const apiKey = assertSarvamApiKey();
  const res = await fetchWithTimeout(`${SARVAM_V2_BASE}/models`, {
    method: "GET",
    headers: { "api-subscription-key": apiKey },
  });
  if (!res.ok) {
    throw new SarvamError(
      `Could not list Token Factory models (${res.status}).`,
      res.status >= 500 ? 502 : res.status,
      "TOKEN_FACTORY_MODELS_FAILED"
    );
  }

  const json = (await res.json()) as {
    data?: Array<{
      id: string;
      display_name?: string;
      type?: string;
      owned_by?: string;
      access?: string;
      access_label?: string;
      context_length?: number;
      supports_image_input?: boolean;
      pricing?: { input?: number | null; output?: number | null };
      description?: string;
    }>;
  };

  const items: TokenFactoryModelInfo[] = (json.data || []).map((m) => ({
    id: m.id,
    displayName: m.display_name || m.id,
    type: m.type || "chat",
    ownedBy: m.owned_by || "sarvam",
    access: m.access || "standard",
    accessLabel: m.access_label || "Serverless",
    contextLength: m.context_length || 0,
    supportsImageInput: Boolean(m.supports_image_input),
    pricingInputInr:
      typeof m.pricing?.input === "number" ? m.pricing.input : null,
    pricingOutputInr:
      typeof m.pricing?.output === "number" ? m.pricing.output : null,
    description: m.description || "",
  }));

  cachedModels = { expiresAt: Date.now() + 5 * 60 * 1000, items };
  return items;
}

/**
 * Semantic candidate pre-filter using `embeddinggemma-2` on Token Factory
 * (`POST /v2/embeddings`). Uses the exact task prefixes required by the model.
 * Returned indices are sorted by descending cosine similarity (dot product).
 */
export async function rankCandidatesWithEmbeddings(params: {
  query: string;
  documents: string[];
  topK: number;
  onTelemetry?: TelemetryCallback;
}): Promise<{ indices: number[]; scores: number[]; requestId: string | null }> {
  const apiKey = assertSarvamApiKey();
  const model = "embeddinggemma-2";
  const t0 = Date.now();
  const input = [
    `task: search result | query: ${params.query.trim().slice(0, 600)}`,
    ...params.documents.map(
      (doc) => `title: none | text: ${doc.trim().slice(0, 1200)}`
    ),
  ];

  const res = await fetchWithTimeout(`${SARVAM_V2_BASE}/embeddings`, {
    method: "POST",
    headers: {
      "api-subscription-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ model, input }),
  });

  const latencyMs = Date.now() - t0;
  if (!res.ok) {
    await emitTelemetry(params.onTelemetry, {
      capability: "match",
      endpoint: "/v2/embeddings",
      model,
      httpStatus: res.status,
      latencyMs,
      ok: false,
      errorCode: `HTTP_${res.status}`,
      meta: { docs: params.documents.length },
    });
    throw new SarvamError(
      `Token Factory embeddings failed (${res.status}).`,
      res.status >= 500 ? 502 : res.status,
      "EMBEDDINGS_FAILED"
    );
  }

  const data = (await res.json()) as {
    id?: string;
    data?: Array<{ index?: number; embedding?: number[] }>;
  };
  const requestId = data.id || res.headers.get("x-request-id") || null;
  const rows = (data.data || []).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  const queryVec = rows[0]?.embedding;
  if (!queryVec || queryVec.length === 0) {
    throw new SarvamError("Embeddings returned empty vector.", 502, "EMPTY_EMBED");
  }

  const scored = params.documents.map((_, i) => {
    const docVec = rows[i + 1]?.embedding || [];
    let dot = 0;
    const len = Math.min(queryVec.length, docVec.length);
    for (let j = 0; j < len; j++) {
      dot += queryVec[j] * docVec[j];
    }
    return { i, dot };
  });

  scored.sort((a, b) => b.dot - a.dot);
  const top = scored.slice(0, params.topK);

  await emitTelemetry(params.onTelemetry, {
    capability: "match",
    endpoint: "/v2/embeddings",
    model,
    requestId,
    httpStatus: res.status,
    latencyMs,
    ok: true,
    meta: { docs: params.documents.length, top_k: params.topK },
  });

  return {
    indices: top.map((t) => t.i),
    scores: top.map((t) => Math.round(t.dot * 1000) / 1000),
    requestId,
  };
}
