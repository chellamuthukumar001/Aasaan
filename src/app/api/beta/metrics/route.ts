import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { listBetaFeedback, listTelemetry } from "@/lib/db";
import { env } from "@/lib/env";
import { summarizeTelemetry } from "@/lib/telemetry";

export async function GET() {
  try {
    const session = await requireRole(["owner", "technician"]);
    const [telemetry, feedback] = await Promise.all([
      listTelemetry(session.workshopId, 150),
      listBetaFeedback(session.workshopId, 100),
    ]);

    const summary = summarizeTelemetry(telemetry);
    const positiveCount = feedback.filter((f) => f.rating === 1).length;
    const negativeCount = feedback.filter((f) => f.rating === -1).length;

    return NextResponse.json({
      activeModels: {
        stt: env.sarvamSttModel(),
        chat: env.sarvamChatModel(),
        translate: env.sarvamTranslateModel(),
        translateFallback: env.sarvamTranslateFallbackModel(),
        tts: env.sarvamTtsModel(),
      },
      sarvamConfigured: Boolean(env.sarvamApiKey()),
      totals: {
        calls: telemetry.length,
        succeeded: telemetry.filter((t) => t.ok).length,
        failed: telemetry.filter((t) => !t.ok).length,
        fallbacks: telemetry.filter((t) => t.fallback_used).length,
        feedbackTotal: feedback.length,
        positiveCount,
        negativeCount,
      },
      summary,
      recentCalls: telemetry.slice(0, 30),
      recentFeedback: feedback.slice(0, 30),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
