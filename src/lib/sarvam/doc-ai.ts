// 8. Document AI — Sarvam Vision (https://api.sarvam.ai/doc-ai/v1)
//    Job: scan old paper workshop logbook pages (photo/PDF) into draft repair
//    records that ALWAYS enter as `status: "pending"` for owner approval.
//    Auth: `api-subscription-key` header only (Bearer is NOT accepted on /doc-ai/v1).
import {
  assertSarvamApiKey,
  emitTelemetry,
  fetchWithTimeout,
  SARVAM_BASE,
  SarvamError,
  type TelemetryCallback,
} from "./http";

const LOGBOOK_EXTRACT_SCHEMA = {
  type: "object",
  properties: {
    entries: {
      type: "array",
      description:
        "Every maintenance or repair row/entry visible on the workshop logbook page.",
      items: {
        type: "object",
        properties: {
          machine: {
            type: "string",
            description: "Machine name or ID written in the logbook.",
          },
          symptom: {
            type: "string",
            description: "Fault, symptom, or complaint described.",
          },
          cause: {
            type: "string",
            description: "Root cause if written, otherwise empty.",
          },
          fix: {
            type: "string",
            description: "Repair steps performed.",
          },
          parts: {
            type: "array",
            items: { type: "string" },
            description: "Spare parts or part numbers replaced.",
          },
          downtime_minutes: {
            type: "integer",
            description: "Downtime in minutes if mentioned (convert hours to minutes).",
          },
          date: {
            type: "string",
            description: "Date written next to the entry if visible.",
          },
        },
      },
    },
  },
};

export interface DocAiDraftEntry {
  machine: string | null;
  symptom: string | null;
  cause: string | null;
  fix: string | null;
  parts: string[];
  downtime_minutes: number | null;
  date: string | null;
}

export interface DocAiJobStatus {
  job_id: string;
  status:
    | "pending"
    | "running"
    | "completed"
    | "partially_completed"
    | "failed"
    | "rejected";
  error?: string | null;
}

export async function createLogbookExtractJob(params: {
  fileBuffer: Buffer;
  filename: string;
  mimeType: string;
  language?: string;
  onTelemetry?: TelemetryCallback;
}): Promise<{ jobId: string; status: string; requestId: string | null }> {
  const apiKey = assertSarvamApiKey();
  const t0 = Date.now();

  const form = new FormData();
  form.append(
    "file",
    new Blob([new Uint8Array(params.fileBuffer)], {
      type: params.mimeType || "image/jpeg",
    }),
    params.filename || "logbook.jpg"
  );
  form.append("schema", JSON.stringify(LOGBOOK_EXTRACT_SCHEMA));
  form.append("language", params.language || "indic");
  form.append("mode", "basic");
  form.append("auto_orient", "true");
  form.append(
    "instructions",
    "Extract each handwritten or printed workshop maintenance repair entry from the logbook page. Keep machine names, part numbers, and measurements verbatim. Do not invent missing values."
  );

  const res = await fetchWithTimeout(`${SARVAM_BASE}/doc-ai/v1/job/extract`, {
    method: "POST",
    headers: { "api-subscription-key": apiKey },
    body: form,
  });

  const latencyMs = Date.now() - t0;
  const reqId = res.headers.get("x-request-id");

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error("[sarvam.doc-ai] create HTTP", res.status, body.slice(0, 300));
    await emitTelemetry(params.onTelemetry, {
      capability: "extract",
      endpoint: "/doc-ai/v1/job/extract",
      model: "sarvam-vision-v1",
      requestId: reqId,
      httpStatus: res.status,
      latencyMs,
      ok: false,
      errorCode: res.status === 401 ? "UNAUTHORIZED" : res.status === 402 ? "INSUFFICIENT_CREDITS" : "DOCAI_FAILED",
      languagePair: params.language || "indic",
    });
    throw new SarvamError(
      `Document AI scan failed (${res.status}). Upload a clear JPG, PNG, or PDF.`,
      res.status >= 500 ? 502 : res.status,
      "DOCAI_FAILED",
      reqId
    );
  }

  const data = (await res.json()) as { job_id: string; status: string };
  await emitTelemetry(params.onTelemetry, {
    capability: "extract",
    endpoint: "/doc-ai/v1/job/extract",
    model: "sarvam-vision-v1",
    requestId: reqId,
    httpStatus: res.status,
    latencyMs,
    ok: true,
    languagePair: params.language || "indic",
    meta: { job_id: data.job_id },
  });

  return { jobId: data.job_id, status: data.status, requestId: reqId };
}

export async function getDocAiJobStatus(jobId: string): Promise<DocAiJobStatus> {
  const apiKey = assertSarvamApiKey();
  const res = await fetchWithTimeout(
    `${SARVAM_BASE}/doc-ai/v1/job/${encodeURIComponent(jobId)}/status`,
    { headers: { "api-subscription-key": apiKey } }
  );
  if (!res.ok) {
    throw new SarvamError(
      `Could not check Document AI job status (${res.status}).`,
      res.status,
      "DOCAI_STATUS_FAILED"
    );
  }
  const data = (await res.json()) as {
    job_id: string;
    status: DocAiJobStatus["status"];
    error?: { message?: string } | null;
  };
  return {
    job_id: data.job_id,
    status: data.status,
    error: data.error?.message || null,
  };
}

export async function getDocAiExtractResults(
  jobId: string
): Promise<{ entries: DocAiDraftEntry[]; rawResult: unknown }> {
  const apiKey = assertSarvamApiKey();
  const res = await fetchWithTimeout(
    `${SARVAM_BASE}/doc-ai/v1/job/${encodeURIComponent(jobId)}/results`,
    { headers: { "api-subscription-key": apiKey } }
  );
  if (!res.ok) {
    throw new SarvamError(
      `Could not fetch Document AI results (${res.status}).`,
      res.status,
      "DOCAI_RESULTS_FAILED"
    );
  }
  const data = (await res.json()) as {
    result?: { entries?: Array<Record<string, unknown>> };
  };

  const rawEntries = Array.isArray(data.result?.entries)
    ? data.result!.entries
    : [];

  const entries: DocAiDraftEntry[] = rawEntries
    .map((e) => {
      const dtRaw = e.downtime_minutes;
      const dtNum =
        typeof dtRaw === "number" && Number.isFinite(dtRaw) && dtRaw >= 0
          ? Math.round(dtRaw)
          : null;
      const parts = Array.isArray(e.parts)
        ? e.parts.map((p) => String(p).trim()).filter(Boolean)
        : [];
      return {
        machine: typeof e.machine === "string" && e.machine.trim() ? e.machine.trim() : null,
        symptom: typeof e.symptom === "string" && e.symptom.trim() ? e.symptom.trim() : null,
        cause: typeof e.cause === "string" && e.cause.trim() ? e.cause.trim() : null,
        fix: typeof e.fix === "string" && e.fix.trim() ? e.fix.trim() : null,
        parts,
        downtime_minutes: dtNum,
        date: typeof e.date === "string" && e.date.trim() ? e.date.trim() : null,
      };
    })
    .filter((e) => e.symptom || e.cause || e.fix || e.machine);

  return { entries, rawResult: data.result || {} };
}
