import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { requireSession } from "@/lib/auth";
import { listMachines } from "@/lib/db";
import { extractRepairFromTranscript } from "@/lib/sarvam";
import { logSarvamTelemetry } from "@/lib/telemetry";

const ExtractRequestSchema = z.object({
  transcript: z.string().trim().min(2).max(3000),
  language: z.string().trim().min(2).max(16).default("ta-IN"),
  selected_machine_id: z.string().trim().optional().nullable(),
});

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json().catch(() => null);
    const parsed = ExtractRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Transcript is required." },
        { status: 400 }
      );
    }

    const machines = await listMachines(session.workshopId);
    const selectedMachine = parsed.data.selected_machine_id
      ? machines.find((m) => m.id === parsed.data.selected_machine_id) || null
      : null;

    const result = await extractRepairFromTranscript({
      transcript: parsed.data.transcript,
      language: parsed.data.language,
      machineNames: machines.map((m) => m.name),
      selectedMachineName: selectedMachine?.name || null,
      onTelemetry: (ev) => logSarvamTelemetry(session.workshopId, ev),
    });

    if (!result.extraction) {
      // Offer manual entry cleanly rather than crashing the flow
      return NextResponse.json({
        extraction: {
          machine: selectedMachine?.name || null,
          symptom: null,
          cause: null,
          fix: null,
          parts: [],
          downtime_minutes: null,
          language: parsed.data.language,
          transcript: parsed.data.transcript,
        },
        needsManualEntry: true,
        retried: result.retried,
        warning:
          "Auto-extraction could not produce valid structured fields. Please fill in manually.",
      });
    }

    // Try matching the extracted machine name back to a real machine ID in this workshop
    const matchedMachine =
      selectedMachine ||
      machines.find(
        (m) =>
          result.extraction?.machine &&
          (m.name.toLowerCase().includes(result.extraction.machine.toLowerCase()) ||
            result.extraction.machine.toLowerCase().includes(m.name.toLowerCase()))
      ) ||
      null;

    return NextResponse.json({
      extraction: result.extraction,
      suggested_machine_id: matchedMachine?.id || null,
      needsManualEntry: false,
      retried: result.retried,
      request_id: result.requestId,
      model: result.model,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
