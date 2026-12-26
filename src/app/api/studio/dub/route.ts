import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { getRepairById } from "@/lib/db";
import { getLangConfig, isValidLang, type LangCode } from "@/lib/languages";
import { LangCodeSchema } from "@/lib/schemas";
import { synthesizeWithBulbul } from "@/lib/sarvam/bulbul";
import { createAndStartDubbingJob } from "@/lib/sarvam/content-studio";
import { readAudioObject } from "@/lib/storage";
import { logSarvamTelemetry } from "@/lib/telemetry";

const DubRequestSchema = z.object({
  repair_id: z.string().min(1),
  target_lang: LangCodeSchema,
});

export async function POST(req: Request) {
  try {
    const session = await requireRole(["owner", "technician"]);
    const body = await req.json().catch(() => null);
    const parsed = DubRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid request." },
        { status: 400 }
      );
    }

    const repair = await getRepairById(
      session.workshopId,
      parsed.data.repair_id
    );
    if (!repair || repair.status !== "approved") {
      return NextResponse.json(
        { error: "Approved repair not found in your workshop." },
        { status: 404 }
      );
    }

    if (!getLangConfig(parsed.data.target_lang).supportsDubbing) {
      return NextResponse.json(
        {
          error: `Content Studio dubbing does not yet support ${getLangConfig(parsed.data.target_lang).label}.`,
        },
        { status: 400 }
      );
    }

    const sourceLang: LangCode = isValidLang(repair.language)
      ? repair.language
      : "ta-IN";
    if (!getLangConfig(sourceLang).supportsDubbing) {
      return NextResponse.json(
        {
          error: `Source language ${getLangConfig(sourceLang).label} is not yet supported by Content Studio dubbing.`,
        },
        { status: 400 }
      );
    }
    if (sourceLang === parsed.data.target_lang) {
      return NextResponse.json(
        { error: "Pick a different target language than the source recording." },
        { status: 400 }
      );
    }

    const onTelemetry = (ev: Parameters<typeof logSarvamTelemetry>[1]) =>
      logSarvamTelemetry(session.workshopId, ev);

    // Use original technician audio if attached; otherwise synthesize source audio with Bulbul
    let mediaBuffer: Buffer | null = null;
    let mimeType = "audio/mpeg";
    if (repair.audio_path) {
      const stored = await readAudioObject(repair.audio_path);
      if (stored) {
        mediaBuffer = stored.buffer;
        mimeType = repair.audio_mime || "audio/webm";
      }
    }
    if (!mediaBuffer) {
      const sourceScript = [repair.symptom, repair.cause, repair.fix]
        .filter(Boolean)
        .join(". ");
      const tts = await synthesizeWithBulbul({
        text: sourceScript || repair.transcript,
        targetLang: sourceLang,
        onTelemetry,
      });
      mediaBuffer = tts.audioBuffer;
      mimeType = tts.mimeType;
    }

    const started = await createAndStartDubbingJob({
      mediaBuffer,
      mimeType,
      sourceLang,
      targetLangs: [parsed.data.target_lang],
      jobName: `Aasaan-${repair.record_code}-${parsed.data.target_lang}`,
      onTelemetry,
    });

    return NextResponse.json(
      {
        job_id: started.jobId,
        status: started.status,
        record_code: repair.record_code,
        source_lang: sourceLang,
        target_lang: parsed.data.target_lang,
      },
      { status: 202 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
