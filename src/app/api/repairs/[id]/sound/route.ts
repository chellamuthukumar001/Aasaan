import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireSession } from "@/lib/auth";
import { getRepairById } from "@/lib/db";
import { canAccessFullRepair } from "@/lib/safety";
import { readAudioObject } from "@/lib/storage";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireSession();
    const { id } = await context.params;
    const repair = await getRepairById(session.workshopId, id);
    if (!repair || !repair.sound_audio_path) {
      return NextResponse.json(
        { error: "Machine sound clip not found." },
        { status: 404 }
      );
    }
    if (session.role === "worker" && repair.status !== "approved") {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }
    if (!canAccessFullRepair(session, repair)) {
      return NextResponse.json(
        { error: "Danger stop: machine sound locked for untrained workers." },
        { status: 403 }
      );
    }

    const obj = await readAudioObject(repair.sound_audio_path);
    if (!obj) {
      return NextResponse.json(
        { error: "Sound file missing." },
        { status: 404 }
      );
    }

    return new NextResponse(new Uint8Array(obj.buffer), {
      status: 200,
      headers: {
        "Content-Type": repair.sound_audio_mime || "audio/webm",
        "Content-Length": String(obj.buffer.length),
        "Cache-Control": "private, max-age=600",
        "Accept-Ranges": "bytes",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
