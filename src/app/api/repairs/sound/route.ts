import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError, normalizeExtension } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { uploadAudioObject } from "@/lib/storage";

// Playback-only machine sound fingerprint upload.
// Strictly NO transcription, classification, or diagnosis is performed on this audio.
const MAX_SOUND_BYTES = 8 * 1024 * 1024;

export async function POST(req: Request) {
  try {
    const session = await requireRole(["technician", "owner"]);
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File) || file.size < 1000) {
      return NextResponse.json(
        { error: "Please record or choose a valid short machine sound clip." },
        { status: 400 }
      );
    }
    if (file.size > MAX_SOUND_BYTES) {
      return NextResponse.json(
        { error: "Sound clip must be under 8 MB." },
        { status: 413 }
      );
    }

    const mimeType =
      (file.type || "audio/webm").split(";")[0].trim().toLowerCase() ||
      "audio/webm";
    const ext = normalizeExtension(mimeType, file.name);
    const buffer = Buffer.from(await file.arrayBuffer());
    const storageKey = `workshops/${session.workshopId}/sounds/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const storedPath = await uploadAudioObject({
      storagePath: storageKey,
      buffer,
      contentType: mimeType,
    });

    return NextResponse.json(
      { sound_audio_path: storedPath, sound_audio_mime: mimeType },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
