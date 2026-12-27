import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireSession } from "@/lib/auth";
import { getRepairById, getTranslationById } from "@/lib/db";
import { canAccessFullRepair } from "@/lib/safety";
import { readAudioObject } from "@/lib/storage";

export async function GET(
  _req: Request,
  context: { params: Promise<{ translationId: string }> }
) {
  try {
    const session = await requireSession();
    const { translationId } = await context.params;
    const tx = await getTranslationById(session.workshopId, translationId);
    if (!tx || !tx.tts_audio_path) {
      return NextResponse.json(
        { error: "Translated audio not found." },
        { status: 404 }
      );
    }

    // Fail closed: verify parent repair is approved (for workers) and not danger-locked
    const repair = await getRepairById(session.workshopId, tx.repair_id);
    if (!repair) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
    if (session.role === "worker" && repair.status !== "approved") {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
    if (!canAccessFullRepair(session, repair)) {
      return NextResponse.json(
        { error: "Danger stop: spoken fix audio locked for untrained workers." },
        { status: 403 }
      );
    }

    const obj = await readAudioObject(tx.tts_audio_path);
    if (!obj) {
      return NextResponse.json(
        { error: "TTS file missing." },
        { status: 404 }
      );
    }

    return new NextResponse(new Uint8Array(obj.buffer), {
      status: 200,
      headers: {
        "Content-Type": tx.tts_audio_mime || "audio/mpeg",
        "Content-Length": String(obj.buffer.length),
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
