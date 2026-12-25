import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireSession } from "@/lib/auth";
import { getTranslationById } from "@/lib/db";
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
