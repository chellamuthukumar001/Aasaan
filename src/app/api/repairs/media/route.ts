import crypto from "crypto";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { appendRepairMedia } from "@/lib/db-v4";
import { uploadAudioObject } from "@/lib/storage";

const ALLOWED_TYPES = new Map<string, { ext: string; kind: "photo" | "video" }>([
  ["image/jpeg", { ext: "jpg", kind: "photo" }],
  ["image/png", { ext: "png", kind: "photo" }],
  ["image/webp", { ext: "webp", kind: "photo" }],
  ["video/mp4", { ext: "mp4", kind: "video" }],
  ["video/webm", { ext: "webm", kind: "video" }],
]);

const MAX_BYTES = 10 * 1024 * 1024; // 10 MB per file

export async function POST(req: Request) {
  try {
    const session = await requireRole(["technician", "owner"]);
    const form = await req.formData();
    const file = form.get("file");
    const repairId = String(form.get("repair_id") || "").trim();
    const caption = String(form.get("caption") || "").trim().slice(0, 200) || null;

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please attach a photo or short video." }, { status: 400 });
    }
    const baseMime = (file.type || "").split(";")[0].trim().toLowerCase();
    const info = ALLOWED_TYPES.get(baseMime);
    if (!info) {
      return NextResponse.json(
        { error: "Only JPG, PNG, WebP photos or MP4/WebM short videos are allowed." },
        { status: 400 }
      );
    }
    if (file.size === 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "File must be smaller than 10 MB." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const storageKey = `workshops/${session.workshopId}/media/${crypto.randomUUID()}.${info.ext}`;
    const storedPath = await uploadAudioObject({
      storagePath: storageKey,
      buffer,
      contentType: baseMime,
    });

    const item = {
      path: storedPath,
      mime: baseMime,
      kind: info.kind,
      caption,
      uploaded_at: new Date().toISOString(),
    };

    if (repairId) {
      const updated = await appendRepairMedia({
        workshopId: session.workshopId,
        repairId,
        items: [item],
      });
      if (!updated) {
        return NextResponse.json({ error: "Repair not found." }, { status: 404 });
      }
    }

    return NextResponse.json({ media: item }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
