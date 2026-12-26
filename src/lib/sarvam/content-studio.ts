// 10. Content Studio — Dubbing API (https://api.sarvam.ai/dubbing)
//     Auth: `api-subscription-key` header ONLY (Bearer is NOT accepted).
//     Job: turn an approved repair's source audio (or a Bulbul-synthesized source
//     clip) into a dubbed training audio clip in another Indian language.
//
//     Lifecycle:
//       1. POST https://api.sarvam.ai/dubbing/jobs  -> job_id + signed upload_url
//       2. PUT  <upload_url> (x-ms-blob-type: BlockBlob)
//       3. POST https://api.sarvam.ai/dubbing/jobs/{job_id}/start
//       4. GET  https://api.sarvam.ai/dubbing/jobs/{job_id}/live-status
//       5. GET  https://api.sarvam.ai/dubbing/jobs/{job_id}/export-status
import { toDubbingLangCode } from "../languages";
import {
  assertSarvamApiKey,
  emitTelemetry,
  fetchWithTimeout,
  SARVAM_BASE,
  SarvamError,
  type TelemetryCallback,
} from "./http";

const DUB_BASE = `${SARVAM_BASE}/dubbing`;

export interface DubExportItem {
  id: string;
  export_type: string;
  target_language: string;
  status: string;
  download_url: string | null;
}

export async function createAndStartDubbingJob(params: {
  mediaBuffer: Buffer;
  mimeType: string;
  sourceLang: string;
  targetLangs: string[];
  jobName: string;
  onTelemetry?: TelemetryCallback;
}): Promise<{ jobId: string; status: string }> {
  const apiKey = assertSarvamApiKey();
  const t0 = Date.now();

  // Step 1: Create job
  const createRes = await fetchWithTimeout(`${DUB_BASE}/jobs`, {
    method: "POST",
    headers: {
      "api-subscription-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      src_lang: toDubbingLangCode(params.sourceLang),
      target_langs: params.targetLangs.map(toDubbingLangCode),
      export_options: ["audio", "srt"],
      voice_cloning: true,
      num_speakers: 1,
      disable_watermark: false,
      register: "modern-colloquial",
      editor_flow: false,
      job_name: params.jobName,
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text().catch(() => "");
    console.error("[sarvam.dubbing] create HTTP", createRes.status, errText.slice(0, 300));
    await emitTelemetry(params.onTelemetry, {
      capability: "tts",
      endpoint: "/dubbing/jobs",
      model: "content-studio-dubbing",
      httpStatus: createRes.status,
      latencyMs: Date.now() - t0,
      ok: false,
      errorCode: createRes.status === 402 ? "INSUFFICIENT_CREDITS" : "DUB_CREATE_FAILED",
      languagePair: `${params.sourceLang}->${params.targetLangs.join(",")}`,
    });
    throw new SarvamError(
      `Content Studio dubbing create failed (${createRes.status}).`,
      createRes.status >= 500 ? 502 : createRes.status,
      "DUB_CREATE_FAILED"
    );
  }

  const created = (await createRes.json()) as {
    data?: { job_id?: string; upload_url?: string | null };
  };
  const jobId = created.data?.job_id;
  const uploadUrl = created.data?.upload_url;
  if (!jobId || !uploadUrl) {
    throw new SarvamError(
      "Content Studio did not return job_id or upload_url.",
      502,
      "DUB_BAD_RESPONSE"
    );
  }

  // Step 2: Upload raw media bytes to signed Azure Blob upload URL
  const putRes = await fetchWithTimeout(
    uploadUrl,
    {
      method: "PUT",
      headers: {
        "Content-Type": params.mimeType || "audio/mpeg",
        "x-ms-blob-type": "BlockBlob",
      },
      body: new Uint8Array(params.mediaBuffer),
    },
    45000
  );
  if (!putRes.ok) {
    throw new SarvamError(
      `Media upload to Content Studio failed (${putRes.status}).`,
      502,
      "DUB_UPLOAD_FAILED"
    );
  }

  // Step 3: Start job
  const startRes = await fetchWithTimeout(
    `${DUB_BASE}/jobs/${encodeURIComponent(jobId)}/start`,
    {
      method: "POST",
      headers: { "api-subscription-key": apiKey },
    }
  );
  if (!startRes.ok) {
    const errText = await startRes.text().catch(() => "");
    console.error("[sarvam.dubbing] start HTTP", startRes.status, errText.slice(0, 300));
    throw new SarvamError(
      `Content Studio job start failed (${startRes.status}).`,
      startRes.status >= 500 ? 502 : startRes.status,
      "DUB_START_FAILED"
    );
  }

  await emitTelemetry(params.onTelemetry, {
    capability: "tts",
    endpoint: "/dubbing/jobs/start",
    model: "content-studio-dubbing",
    httpStatus: startRes.status,
    latencyMs: Date.now() - t0,
    ok: true,
    languagePair: `${params.sourceLang}->${params.targetLangs.join(",")}`,
    meta: { job_id: jobId },
  });

  return { jobId, status: "queued" };
}

export async function getDubbingJobStatusAndExports(jobId: string): Promise<{
  jobId: string;
  liveStatus: string;
  progressPercent: number | null;
  exports: DubExportItem[];
}> {
  const apiKey = assertSarvamApiKey();
  const [liveRes, expRes] = await Promise.all([
    fetchWithTimeout(`${DUB_BASE}/jobs/${encodeURIComponent(jobId)}/live-status`, {
      headers: { "api-subscription-key": apiKey },
    }),
    fetchWithTimeout(`${DUB_BASE}/jobs/${encodeURIComponent(jobId)}/export-status`, {
      headers: { "api-subscription-key": apiKey },
    }),
  ]);

  if (!liveRes.ok) {
    throw new SarvamError(
      `Could not check dubbing status (${liveRes.status}).`,
      liveRes.status,
      "DUB_STATUS_FAILED"
    );
  }

  const liveJson = (await liveRes.json()) as {
    data?: {
      status?: string;
      progress?: number;
      completion_percentage?: number;
    };
  };
  const expJson = expRes.ok
    ? ((await expRes.json()) as { data?: { exports?: DubExportItem[] } })
    : { data: { exports: [] } };

  return {
    jobId,
    liveStatus: liveJson.data?.status || "unknown",
    progressPercent:
      typeof liveJson.data?.completion_percentage === "number"
        ? liveJson.data.completion_percentage
        : typeof liveJson.data?.progress === "number"
          ? liveJson.data.progress
          : null,
    exports: expJson.data?.exports || [],
  };
}
