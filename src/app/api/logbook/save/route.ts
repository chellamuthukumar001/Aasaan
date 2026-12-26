import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { createRepair, getMachineById } from "@/lib/db";
import { LangCodeSchema } from "@/lib/schemas";

const SaveDraftsSchema = z.object({
  machine_id: z.string().min(1),
  language: LangCodeSchema.default("ta-IN"),
  entries: z
    .array(
      z.object({
        symptom: z.string().trim().max(500).nullable().optional(),
        cause: z.string().trim().max(500).nullable().optional(),
        fix: z.string().trim().max(1000).nullable().optional(),
        parts: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
        downtime_minutes: z.number().int().min(0).max(10080).nullable().optional(),
        date: z.string().trim().max(60).nullable().optional(),
      })
    )
    .min(1)
    .max(25),
});

// Saves Document AI scanned logbook rows STRICTLY as `status: "pending"` drafts
// so the workshop owner must review & approve every scanned entry before use.
export async function POST(req: Request) {
  try {
    const session = await requireRole(["owner", "technician"]);
    const body = await req.json().catch(() => null);
    const parsed = SaveDraftsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid draft entries." },
        { status: 400 }
      );
    }

    const machine = await getMachineById(
      session.workshopId,
      parsed.data.machine_id
    );
    if (!machine) {
      return NextResponse.json(
        { error: "Machine not found in your workshop." },
        { status: 404 }
      );
    }

    const saved = [];
    for (const e of parsed.data.entries) {
      const summaryLines = [
        "[Scanned from paper logbook via Sarvam Document AI]",
        e.date ? `Date: ${e.date}` : null,
        e.symptom ? `Symptom: ${e.symptom}` : null,
        e.cause ? `Cause: ${e.cause}` : null,
        e.fix ? `Fix: ${e.fix}` : null,
      ].filter(Boolean);

      const repair = await createRepair({
        workshopId: session.workshopId,
        machineId: machine.id,
        symptom: e.symptom || null,
        cause: e.cause || null,
        fix: e.fix || null,
        parts: e.parts,
        downtimeMinutes: e.downtime_minutes ?? null,
        language: parsed.data.language,
        transcript: summaryLines.join(" | "),
        audioPath: null,
        audioMime: null,
        technicianId: session.userId,
        technicianName: `${session.name} (Logbook Scan)`,
        status: "pending", // ALWAYS pending — requires explicit owner approval!
        consentGiven: true,
      });
      saved.push(repair);
    }

    return NextResponse.json({ saved, count: saved.length }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
