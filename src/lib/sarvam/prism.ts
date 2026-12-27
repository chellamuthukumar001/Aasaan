// 3. Sarvam Prism (sarvam-prism, POST https://api.sarvam.ai/v2/systemone)
//    Job: score whether EACH approved past repair matches the new fault (calibrated
//    noul probability) AND rate urgency (low | moderate | high | critical).
//
//    Live-tested calibration on our suite:
//      - HIT  (Hindi spindle noise+heat -> Tamil FIX-1001): noul = 0.973
//      - MISS (Hindi blank display      -> Tamil FIX-1001): noul = 0.021
//      - MISS (Hindi electrical smoke   -> Tamil FIX-1001): noul = 0.041 (urgency: critical)
//    Default threshold: 0.60 (configurable via SARVAM_PRISM_MATCH_THRESHOLD).
import {
  assertSarvamApiKey,
  emitTelemetry,
  fetchWithTimeout,
  SARVAM_V2_BASE,
  SarvamError,
  type TelemetryCallback,
} from "./http";

export const PRISM_MODEL = "sarvam-prism";
export const DEFAULT_PRISM_THRESHOLD = 0.6;

export type UrgencyLevel = "low" | "moderate" | "high" | "critical";

export interface PrismMatchCandidate {
  record_code: string;
  symptom: string | null;
  cause: string | null;
  fix: string | null;
  parts: string[];
  language: string;
  transcript: string;
  /** Owner-approved "Not this one" notes only (pending/dismissed never included). */
  rejection_notes?: string[];
}

export interface PrismScoredMatch {
  record_id: string;
  probability: number; // 0..1 calibrated yes probability
  confidence: "high" | "medium";
  reason: string;
}

export interface PrismResult {
  matches: PrismScoredMatch[];
  uncertain: boolean;
  urgency: UrgencyLevel;
  urgencyScore: number; // 0..3
  urgencyConfidence: number; // 0..1
  threshold: number;
  requestId: string | null;
  model: string;
}

interface SystemOneResponse {
  model: string;
  answers: Record<
    string,
    {
      type: "noul" | "score" | "choice";
      noul?: number;
      score?: number;
      confidence?: number;
      legend?: Record<string, string>;
    }
  >;
}

export function getPrismThreshold(): number {
  const raw = Number(process.env.SARVAM_PRISM_MATCH_THRESHOLD);
  if (Number.isFinite(raw) && raw > 0.1 && raw < 0.99) return raw;
  return DEFAULT_PRISM_THRESHOLD;
}

export async function scoreRepairsWithPrism(params: {
  query: string;
  queryLanguage: string;
  machineName: string;
  candidates: PrismMatchCandidate[];
  threshold?: number;
  onTelemetry?: TelemetryCallback;
}): Promise<PrismResult> {
  const threshold = params.threshold ?? getPrismThreshold();
  if (params.candidates.length === 0) {
    return {
      matches: [],
      uncertain: true,
      urgency: "moderate",
      urgencyScore: 1,
      urgencyConfidence: 0,
      threshold,
      requestId: null,
      model: PRISM_MODEL,
    };
  }

  const apiKey = assertSarvamApiKey();
  const t0 = Date.now();

  // Score ALL approved candidates for this machine + fault urgency in ONE /v2/systemone call!
  // Note: sarvam-prism rejects temperature/max_tokens/stream with 422, so omit them completely.
  const questions: Record<string, unknown> = {
    urgency: {
      type: "score",
      instructions:
        "How urgent is new_fault_query for workshop safety, fire/electrical risk, and machine downtime?",
      criteria: ["low", "moderate", "high", "critical"],
    },
  };

  for (const c of params.candidates) {
    questions[`match_${c.record_code}`] = {
      type: "noul",
      instructions: `Does past_repairs["${c.record_code}"] genuinely describe the same or very similar mechanical/electrical fault as new_fault_query (compare meaning across Tamil, Hindi, English, and code-mixed speech)? If approved_not_this_notes lists a reason why this record did NOT match a similar query, lower the match probability accordingly.`,
    };
  }

  const pastRepairsMap: Record<string, unknown> = {};
  for (const c of params.candidates) {
    pastRepairsMap[c.record_code] = {
      language: c.language,
      symptom: c.symptom,
      cause: c.cause,
      fix: c.fix,
      parts: c.parts,
      transcript: c.transcript.slice(0, 350),
      ...(c.rejection_notes && c.rejection_notes.length > 0
        ? { approved_not_this_notes: c.rejection_notes.slice(0, 5) }
        : {}),
    };
  }

  const res = await fetchWithTimeout(`${SARVAM_V2_BASE}/systemone`, {
    method: "POST",
    headers: {
      "api-subscription-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: PRISM_MODEL,
      state: {
        machine: params.machineName,
        query_language: params.queryLanguage,
        new_fault_query: params.query,
        past_repairs: pastRepairsMap,
      },
      questions,
    }),
  });

  const latencyMs = Date.now() - t0;
  const headerReqId = res.headers.get("x-request-id");

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error("[sarvam.prism] HTTP", res.status, body.slice(0, 300));
    await emitTelemetry(params.onTelemetry, {
      capability: "match",
      endpoint: "/v2/systemone",
      model: PRISM_MODEL,
      requestId: headerReqId,
      httpStatus: res.status,
      latencyMs,
      ok: false,
      errorCode: res.status === 402 ? "INSUFFICIENT_CREDITS" : "PRISM_FAILED",
      languagePair: params.queryLanguage,
      meta: { candidate_count: params.candidates.length },
    });
    throw new SarvamError(
      `Sarvam Prism scoring failed (${res.status}).`,
      res.status >= 500 ? 502 : res.status,
      "PRISM_FAILED",
      headerReqId
    );
  }

  const data = (await res.json()) as SystemOneResponse;

  // Extract calibrated urgency level
  const urgAns = data.answers?.urgency;
  const urgencyScore =
    typeof urgAns?.score === "number" ? Number(urgAns.score.toFixed(2)) : 1;
  const urgencyConfidence =
    typeof urgAns?.confidence === "number"
      ? Number(urgAns.confidence.toFixed(3))
      : 0;
  const urgencyLabels: UrgencyLevel[] = ["low", "moderate", "high", "critical"];
  const urgencyIdx = Math.min(3, Math.max(0, Math.round(urgencyScore)));
  const urgency: UrgencyLevel = urgencyLabels[urgencyIdx];

  // Collect calibrated probabilities for each approved candidate (never invents IDs)
  const scored: PrismScoredMatch[] = [];
  for (const c of params.candidates) {
    const ans = data.answers?.[`match_${c.record_code}`];
    const prob = typeof ans?.noul === "number" ? ans.noul : 0;
    if (prob >= threshold) {
      scored.push({
        record_id: c.record_code,
        probability: Number(prob.toFixed(3)),
        confidence: prob >= 0.8 ? "high" : "medium",
        reason: `Prism match score ${Math.round(prob * 100)}% (threshold ${Math.round(threshold * 100)}%)`,
      });
    }
  }

  scored.sort((a, b) => b.probability - a.probability);
  const topMatches = scored.slice(0, 3);

  await emitTelemetry(params.onTelemetry, {
    capability: "match",
    endpoint: "/v2/systemone",
    model: PRISM_MODEL,
    requestId: headerReqId,
    httpStatus: res.status,
    latencyMs,
    ok: true,
    languagePair: params.queryLanguage,
    meta: {
      candidate_count: params.candidates.length,
      matched_count: topMatches.length,
      top_prob: topMatches[0]?.probability ?? 0,
      urgency,
      threshold,
    },
  });

  return {
    matches: topMatches,
    uncertain: topMatches.length === 0,
    urgency,
    urgencyScore,
    urgencyConfidence,
    threshold,
    requestId: headerReqId,
    model: PRISM_MODEL,
  };
}
