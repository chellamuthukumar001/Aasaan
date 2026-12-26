// 2. Sarvam 105B (sarvam-105b) via Token Factory (/v2/chat/completions)
//    Job: extract symptom, cause, fix, parts[] and downtime_minutes as strict Zod-validated JSON
//    (and evaluate training mode practice answers strictly against an approved repair).
import { env } from "../env";
import {
  RepairExtractionSchema,
  TrainingEvalOutputSchema,
  type RepairExtraction,
} from "../schemas";
import {
  safeJsonFromText,
  SarvamError,
  type TelemetryCallback,
} from "./http";
import { callTokenFactoryChatJson } from "./token-factory";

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

  // Labeled prose avoids sarvam-105b echoing JSON-stringified user inputs verbatim.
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
      const { content: raw, requestId } = await callTokenFactoryChatJson({
        model: activeModel,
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
        const obj = parsedJson as Record<string, unknown>;
        obj.transcript = params.transcript;
        if (!obj.language) obj.language = params.language;
        for (const k of ["machine", "symptom", "cause", "fix", "downtime_minutes"]) {
          if (obj[k] === undefined) obj[k] = null;
        }
        if (!Array.isArray(obj.parts)) obj.parts = [];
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

  const { content, requestId } = await callTokenFactoryChatJson({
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
