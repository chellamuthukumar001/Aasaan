import { NextResponse } from "next/server";
import { AuthError } from "./auth";
import { SarvamError } from "./sarvam";

export function handleApiError(err: unknown) {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  if (err instanceof SarvamError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: err.status }
    );
  }
  const message =
    err instanceof Error ? err.message : "Unexpected server error.";
  console.error("[api.error]", message);
  return NextResponse.json({ error: message }, { status: 500 });
}

export function normalizeExtension(mimeType: string, filename = ""): string {
  const lowerMime = (mimeType || "").toLowerCase();
  if (lowerMime.includes("mp4") || lowerMime.includes("m4a")) return "m4a";
  if (lowerMime.includes("mpeg") || lowerMime.includes("mp3")) return "mp3";
  if (lowerMime.includes("wav")) return "wav";
  if (lowerMime.includes("ogg") || lowerMime.includes("opus")) return "ogg";
  if (lowerMime.includes("flac")) return "flac";
  if (lowerMime.includes("webm")) return "webm";
  const ext = filename.split(".").pop()?.toLowerCase();
  if (ext && ["webm", "wav", "mp3", "m4a", "mp4", "ogg", "aac", "flac"].includes(ext)) {
    return ext;
  }
  return "webm";
}
