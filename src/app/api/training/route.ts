import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireSession } from "@/lib/auth";
import {
  createTrainingAttempt,
  getRepairById,
  listRepairs,
  listTrainingAttempts,
} from "@/lib/db";
import { SAFETY_BANNER_TEXT } from "@/lib/languages";
import { canAccessFullRepair } from "@/lib/safety";
import { evaluateTrainingAnswer } from "@/lib/sarvam";
import { TrainingEvaluateSchema } from "@/lib/schemas";
import { logSarvamTelemetry } from "@/lib/telemetry";

export async function GET() {
  try {
    const session = await requireSession();
    const [approvedRepairs, attempts] = await Promise.all([
      listRepairs({ workshopId: session.workshopId, status: "approved" }),
      listTrainingAttempts(session.workshopId, 20),
    ]);

    // Exclude danger-locked repairs from training scenarios for untrained workers
    const scenarios = approvedRepairs
      .filter((r) => canAccessFullRepair(session, r))
      .map((r) => ({
      repair_id: r.id,
      record_code: r.record_code,
      machine_id: r.machine_id,
      machine_name: r.machine_name || "Workshop Machine",
      language: r.language,
      symptom: r.symptom || r.transcript.slice(0, 120),
      is_sample: r.is_sample,
      created_at: r.created_at,
    }));

    return NextResponse.json({ scenarios, attempts });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json().catch(() => null);
    const parsed = TrainingEvaluateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please explain your first check." },
        { status: 400 }
      );
    }

    const repair = await getRepairById(session.workshopId, parsed.data.repair_id);
    if (!repair || repair.status !== "approved") {
      return NextResponse.json(
        { error: "Training scenario not found in your workshop." },
        { status: 404 }
      );
    }
    if (!canAccessFullRepair(session, repair)) {
      return NextResponse.json(
        { error: "Danger stop: this high-risk repair is locked for untrained workers." },
        { status: 403 }
      );
    }

    const evalResult = await evaluateTrainingAnswer({
      machineName: repair.machine_name || "Machine",
      symptom: repair.symptom,
      cause: repair.cause,
      fix: repair.fix,
      parts: repair.parts,
      workerAnswer: parsed.data.worker_answer,
      language: parsed.data.language,
      onTelemetry: (ev) => logSarvamTelemetry(session.workshopId, ev),
    });

    const attempt = await createTrainingAttempt({
      workshopId: session.workshopId,
      userId: session.userId,
      userName: session.name,
      repairId: repair.id,
      recordCode: repair.record_code,
      language: parsed.data.language,
      workerAnswer: parsed.data.worker_answer,
      score: evalResult.score,
      safetyMentioned: evalResult.safety_mentioned,
      matchedPoints: evalResult.matched_points,
      missedPoints: evalResult.missed_points,
      coachFeedback: evalResult.coach_feedback,
    });

    return NextResponse.json({
      safety: SAFETY_BANNER_TEXT,
      attempt,
      approved_answer: {
        record_code: repair.record_code,
        symptom: repair.symptom,
        cause: repair.cause,
        fix: repair.fix,
        parts: repair.parts,
        technician_name: repair.technician_name,
        audio_url: repair.audio_path ? `/api/repairs/${repair.id}/audio` : null,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
