import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { createLogbookExtractJob } from "@/lib/sarvam/doc-ai";
import { logSarvamTelemetry } from "@/lib/telemetry";

const MAX_DOC_BYTES = 15 * 1024 * 1024;
const ALLOWED_MIME = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/tiff",
  "image/webp",
]);

export async function POST(req: Request) {
  try {
    const session = await requireRole(["owner", "technician"]);
    const formData = await req.formData();
    const file = formData.get("file");
    const language = String(formData.get("language") || "indic");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please upload a photo or PDF of the logbook page." },
        { status: 400 }
      );
    }
    if (file.size === 0 || file.size > MAX_DOC_BYTES) {
      return NextResponse.json(
        { error: "File must be under 15 MB." },
        { status: 413 }
      );
    }
    if (file.type && !ALLOWED_MIME.has(file.type)) {
      return NextResponse.json(
        { error: "Upload a JPG, PNG, WebP, TIFF, or PDF file." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const job = await createLogbookExtractJob({
      fileBuffer: buffer,
      filename: file.name || "logbook.jpg",
      mimeType: file.type || "image/jpeg",
      language,
      onTelemetry: (ev) => logSarvamTelemetry(session.workshopId, ev),
    });

    return NextResponse.json(job, { status: 202 });
  } catch (err) {
    return handleApiError(err);
  }
}
