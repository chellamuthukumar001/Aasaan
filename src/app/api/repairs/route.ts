import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole, requireSession } from "@/lib/auth";
import {
  createRepair,
  getMachineById,
  listRepairs,
  resolveOpenFault,
} from "@/lib/db";
import { env } from "@/lib/env";
import { sanitizeRepairForUser } from "@/lib/safety";
import { RepairStatusSchema, SaveRepairSchema } from "@/lib/schemas";

export async function GET(req: Request) {
  try {
    const session = await requireSession();
    const url = new URL(req.url);
    const machineId = url.searchParams.get("machine_id") || undefined;
    const rawStatus = url.searchParams.get("status");
    const statusParsed = rawStatus
      ? RepairStatusSchema.safeParse(rawStatus)
      : null;

    if (rawStatus && !statusParsed?.success) {
      return NextResponse.json({ error: "Invalid status filter." }, { status: 400 });
    }

    // Workers only ever see approved repairs for their own workshop.
    const status =
      session.role === "worker"
        ? "approved"
        : statusParsed?.success
          ? statusParsed.data
          : undefined;

    const repairs = await listRepairs({
      workshopId: session.workshopId,
      machineId,
      status,
    });

    const safeRepairs = repairs.map((r) => sanitizeRepairForUser(session, r));
    return NextResponse.json({ repairs: safeRepairs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireRole(["technician", "owner"]);
    const body = await req.json().catch(() => null);
    const parsed = SaveRepairSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid repair data." },
        { status: 400 }
      );
    }

    // Verify machine belongs strictly to this workshop
    const machine = await getMachineById(
      session.workshopId,
      parsed.data.machine_id
    );
    if (!machine) {
      return NextResponse.json(
        { error: "Selected machine does not belong to your workshop." },
        { status: 404 }
      );
    }

    // Safety: ensure audio_path and sound_audio_path (if sent) are strictly scoped to this workshop
    const audioPath = parsed.data.audio_path || null;
    if (audioPath && !audioPath.startsWith(`workshops/${session.workshopId}/`)) {
      return NextResponse.json(
        { error: "Invalid audio reference for this workshop." },
        { status: 403 }
      );
    }
    const soundAudioPath = parsed.data.sound_audio_path || null;
    if (
      soundAudioPath &&
      !soundAudioPath.startsWith(`workshops/${session.workshopId}/`)
    ) {
      return NextResponse.json(
        { error: "Invalid sound clip reference for this workshop." },
        { status: 403 }
      );
    }

    const mediaItems = (parsed.data.media_items || []).filter((it) =>
      it.path.startsWith(`workshops/${session.workshopId}/`)
    );

    // Retirement mode & explicit draft requests ALWAYS enter as pending for review.
    const initialStatus = parsed.data.force_pending
      ? "pending"
      : env.autoApproveNewRepairs() || session.role === "owner"
        ? "approved"
        : "pending";

    const repair = await createRepair({
      workshopId: session.workshopId,
      machineId: machine.id,
      symptom: parsed.data.symptom || null,
      cause: parsed.data.cause || null,
      fix: parsed.data.fix || null,
      parts: parsed.data.parts,
      downtimeMinutes: parsed.data.downtime_minutes ?? null,
      language: parsed.data.language,
      transcript: parsed.data.transcript,
      audioPath,
      audioMime: parsed.data.audio_mime || null,
      technicianId: session.userId,
      technicianName: session.name,
      status: initialStatus,
      consentGiven: true,
      noticedFirst: parsed.data.noticed_first || null,
      ruledOut: parsed.data.ruled_out || null,
      beginnerPitfall: parsed.data.beginner_pitfall || null,
      soundAudioPath,
      soundAudioMime: parsed.data.sound_audio_mime || null,
      mediaItems,
    });

    if (parsed.data.resolve_fault_id) {
      await resolveOpenFault({
        workshopId: session.workshopId,
        faultId: parsed.data.resolve_fault_id,
        repairId: repair.id,
      });
    }

    return NextResponse.json({ repair }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
