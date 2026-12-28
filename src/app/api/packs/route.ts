import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { createRepair, getMachineById } from "@/lib/db";
import { appendAuditLog } from "@/lib/db-v4";
import { KNOWLEDGE_PACKS } from "@/lib/knowledge-packs";

const ImportSchema = z.object({
  pack_id: z.string().min(1),
  machine_id: z.string().min(1),
});

export async function GET() {
  try {
    await requireRole(["owner", "technician"]);
    return NextResponse.json({ packs: KNOWLEDGE_PACKS });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireRole(["owner"]);
    const body = await req.json().catch(() => null);
    const parsed = ImportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Select a pack and target machine." }, { status: 400 });
    }
    const pack = KNOWLEDGE_PACKS.find((p) => p.id === parsed.data.pack_id);
    if (!pack) {
      return NextResponse.json({ error: "Starter pack not found." }, { status: 404 });
    }
    const machine = await getMachineById(session.workshopId, parsed.data.machine_id);
    if (!machine) {
      return NextResponse.json({ error: "Machine not found in your workshop." }, { status: 404 });
    }

    const imported = [];
    for (const item of pack.items) {
      const rec = await createRepair({
        workshopId: session.workshopId,
        machineId: machine.id,
        symptom: item.symptom,
        cause: item.cause,
        fix: item.fix,
        parts: item.parts,
        downtimeMinutes: item.downtime_minutes,
        language: item.language,
        transcript: `[Starter Pack: ${pack.title}] ${item.symptom} — ${item.fix}`,
        audioPath: null,
        audioMime: null,
        technicianId: session.userId,
        technicianName: `${pack.machineModel} Pack`,
        status: "pending", // ALWAYS require owner approval before going live!
        consentGiven: true,
        noticedFirst: item.noticed_first,
        ruledOut: item.ruled_out,
        beginnerPitfall: item.beginner_pitfall,
      });
      imported.push(rec.record_code);
    }

    await appendAuditLog({
      workshopId: session.workshopId,
      actor: session,
      action: "pack.imported",
      targetType: "knowledge_pack",
      targetId: pack.id,
      details: { machine: machine.name, imported_count: imported.length },
    });

    return NextResponse.json({ imported_count: imported.length, record_codes: imported }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
