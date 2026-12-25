import { NextResponse } from "next/server";
import { handleApiError, normalizeExtension } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { listMachines } from "@/lib/db";
import { isValidLang } from "@/lib/languages";
import { compareSaarasModes } from "@/lib/sarvam";
import { logSarvamTelemetry } from "@/lib/telemetry";

// Beta Lab A/B probe: runs Saaras v4 `codemix + keyterms` vs plain `transcribe`
// on the exact same shop-floor clip to measure real accuracy & latency differences.
export async function POST(req: Request) {
  try {
    const session = await requireRole(["owner", "technician"]);
    const formData = await req.formData();
    const file = formData.get("file");
    const language = String(formData.get("language") || "ta-IN");

    if (!(file instanceof File) || file.size < 1000) {
      return NextResponse.json(
        { error: "Please record or upload a valid audio clip (under 30s)." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = file.type || "audio/webm";
    const ext = normalizeExtension(mimeType, file.name);
    const machines = await listMachines(session.workshopId);

    const results = await compareSaarasModes({
      audioBuffer: buffer,
      filename: `probe.${ext}`,
      mimeType,
      languageCode: isValidLang(language) ? language : "unknown",
      extraKeyterms: machines.map((m) => m.name),
      onTelemetry: (ev) => logSarvamTelemetry(session.workshopId, ev),
    });

    return NextResponse.json(results);
  } catch (err) {
    return handleApiError(err);
  }
}
