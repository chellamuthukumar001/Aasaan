import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError, normalizeExtension } from "@/lib/api-utils";
import { requireSession } from "@/lib/auth";
import { listMachines } from "@/lib/db";
import { isValidLang } from "@/lib/languages";
import { dictateRepairNote } from "@/lib/sarvam/dictate";
import { transcribeWithSaaras } from "@/lib/sarvam/saaras";
import { uploadAudioObject } from "@/lib/storage";
import { logSarvamTelemetry } from "@/lib/telemetry";

const MAX_AUDIO_BYTES = 12 * 1024 * 1024; // 12 MB safety cap

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const formData = await req.formData();
    const file = formData.get("file");
    const languageHint = String(formData.get("language") || "unknown");
    const purpose = String(formData.get("purpose") || "record"); // "record" | "ask"
    const consent = String(formData.get("consent") || "false") === "true";

    if (purpose === "record" && !consent) {
      return NextResponse.json(
        { error: "Please confirm voice recording consent before transcribing." },
        { status: 400 }
      );
    }

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No audio file received. Please record again." },
        { status: 400 }
      );
    }
    if (file.size < 1000) {
      return NextResponse.json(
        {
          error:
            "Audio looks silent or too short. Please speak closer to the mic or type instead.",
          code: "AUDIO_TOO_SHORT",
        },
        { status: 400 }
      );
    }
    if (file.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Audio file is too large. Keep recordings under 30 seconds." },
        { status: 413 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = Buffer.from(arrayBuffer);
    const mimeType =
      (file.type || "audio/webm").split(";")[0].trim().toLowerCase() ||
      "audio/webm";
    const ext = normalizeExtension(mimeType, file.name);
    const filename = `clip.${ext}`;

    // Upload original audio FIRST for "record" purpose so we never lose it on API failure
    let audioPath: string | null = null;
    if (purpose === "record") {
      const storageKey = `workshops/${session.workshopId}/recordings/${Date.now()}-${crypto.randomUUID()}.${ext}`;
      try {
        audioPath = await uploadAudioObject({
          storagePath: storageKey,
          buffer: audioBuffer,
          contentType: mimeType,
        });
      } catch (uploadErr) {
        console.warn("[transcribe] Audio save warning:", uploadErr);
      }
    }

    const onTelemetry = (ev: Parameters<typeof logSarvamTelemetry>[1]) =>
      logSarvamTelemetry(session.workshopId, ev);

    // Clear separation of jobs:
    // - Record screen (technician repair notes) -> Dictate (POST /v2/dictate) for clean, punctuated text
    // - Ask screen (worker fault queries)       -> Saaras v4 (POST /speech-to-text) with codemix + keyterms
    if (purpose === "record") {
      const dictated = await dictateRepairNote({
        audioBuffer,
        filename,
        mimeType,
        languageCode: isValidLang(languageHint) ? languageHint : "unknown",
        onTelemetry,
      });

      const finalText = (dictated.text || dictated.transcript || "").trim();
      if (finalText.length < 2) {
        return NextResponse.json(
          {
            error:
              "Could not hear clear speech (silent or noisy audio). Please retry or type manually.",
            code: "EMPTY_TRANSCRIPT",
            audio_path: audioPath,
            audio_mime: mimeType,
          },
          { status: 422 }
        );
      }

      return NextResponse.json({
        transcript: finalText,
        raw_transcript: dictated.transcript,
        language_code: isValidLang(dictated.languageCode)
          ? dictated.languageCode
          : isValidLang(languageHint)
            ? languageHint
            : "ta-IN",
        audio_path: audioPath,
        audio_mime: mimeType,
        request_id: dictated.requestId,
        model: dictated.model,
        engine: "dictate",
        degraded: dictated.degraded,
      });
    }

    // Dynamic keyterms for Ask screen: this workshop's machine names boost Tanglish/Hinglish recall
    const machines = await listMachines(session.workshopId);
    const machineTerms = machines.map((m) => m.name);

    const stt = await transcribeWithSaaras({
      audioBuffer,
      filename,
      mimeType,
      languageCode: isValidLang(languageHint) ? languageHint : "unknown",
      mode: "codemix",
      extraKeyterms: machineTerms,
      onTelemetry,
    });

    if (!stt.transcript || stt.transcript.trim().length < 2) {
      return NextResponse.json(
        {
          error:
            "Could not hear clear speech (silent or noisy audio). Please retry or type manually.",
          code: "EMPTY_TRANSCRIPT",
          audio_path: audioPath,
          audio_mime: mimeType,
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      transcript: stt.transcript,
      language_code: isValidLang(stt.languageCode)
        ? stt.languageCode
        : isValidLang(languageHint)
          ? languageHint
          : "ta-IN",
      language_probability: stt.languageProbability,
      audio_path: audioPath,
      audio_mime: mimeType,
      request_id: stt.requestId,
      model: stt.model,
      engine: "saaras",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
