import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireSession } from "@/lib/auth";
import { getRepairById } from "@/lib/db";
import { canAccessFullRepair } from "@/lib/safety";
import { readAudioObject } from "@/lib/storage";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string; idx: string }> }
) {
  try {
    const session = await requireSession();
    const { id, idx } = await context.params;
    const index = Number.parseInt(idx, 10);
    if (!Number.isFinite(index) || index < 0) {
      return NextResponse.json({ error: "Invalid media index." }, { status: 400 });
    }

    const repair = await getRepairById(session.workshopId, id);
    if (!repair) {
      return NextResponse.json({ error: "Repair not found." }, { status: 404 });
    }
    if (session.role === "worker" && repair.status !== "approved") {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
    if (!canAccessFullRepair(session, repair)) {
      return NextResponse.json(
        { error: "Danger stop: repair media locked for untrained workers." },
        { status: 403 }
      );
    }

    const items = Array.isArray(repair.media_items) ? repair.media_items : [];
    const media = items[index];
    if (!media?.path || !media.path.startsWith(`workshops/${session.workshopId}/`)) {
      return NextResponse.json({ error: "Media not found." }, { status: 404 });
    }

    const obj = await readAudioObject(media.path);
    if (!obj) {
      return NextResponse.json({ error: "Media file missing." }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(obj.buffer), {
      status: 200,
      headers: {
        "Content-Type": media.mime || "application/octet-stream",
        "Content-Length": String(obj.buffer.length),
        "Cache-Control": "private, max-age=600",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
