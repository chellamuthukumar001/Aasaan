import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { listBetaFeedback, listTelemetry } from "@/lib/db";
import { env } from "@/lib/env";
import { summarizeTelemetry } from "@/lib/telemetry";

export async function GET(req: Request) {
  try {
    const session = await requireRole(["owner", "technician"]);
    const url = new URL(req.url);
    const format = url.searchParams.get("format") || "md";

    const [telemetry, feedback] = await Promise.all([
      listTelemetry(session.workshopId, 300),
      listBetaFeedback(session.workshopId, 200),
    ]);

    const summary = summarizeTelemetry(telemetry);
    const generatedAt = new Date().toISOString();

    if (format === "json") {
      return new NextResponse(
        JSON.stringify(
          {
            project: "Aasaan (ஆசான்)",
            track: "Sarvam End-Year Hackathon — Beta Testers Track",
            workshop_code: session.workshopCode,
            generated_at: generatedAt,
            models: {
              stt: env.sarvamSttModel(),
              chat: env.sarvamChatModel(),
              translate: env.sarvamTranslateModel(),
              translate_fallback: env.sarvamTranslateFallbackModel(),
              tts: env.sarvamTtsModel(),
            },
            summary,
            recent_requests: telemetry.slice(0, 50).map((t) => ({
              capability: t.capability,
              endpoint: t.endpoint,
              model: t.model,
              request_id: t.request_id,
              http_status: t.http_status,
              latency_ms: t.latency_ms,
              ok: t.ok,
              fallback_used: t.fallback_used,
              error_code: t.error_code,
              language_pair: t.language_pair,
              meta: t.meta,
              created_at: t.created_at,
            })),
            feedback: feedback.map((f) => ({
              capability: f.capability,
              rating: f.rating,
              tag: f.tag,
              comment: f.comment,
              model: f.model,
              request_id: f.request_id,
              repair_code: f.repair_code,
              created_at: f.created_at,
            })),
          },
          null,
          2
        ),
        {
          status: 200,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Disposition": `attachment; filename="aasaan-sarvam-beta-report.json"`,
          },
        }
      );
    }

    const lines: string[] = [
      `# Aasaan — Sarvam Beta Testers Field Report`,
      ``,
      `- **Generated:** ${generatedAt}`,
      `- **Workshop:** \`${session.workshopCode}\` (anonymized — no audio, no transcripts, no PII)`,
      `- **Models:** STT \`${env.sarvamSttModel()}\` · Chat \`${env.sarvamChatModel()}\` · Translate \`${env.sarvamTranslateModel()}\` (fallback \`${env.sarvamTranslateFallbackModel()}\`) · TTS \`${env.sarvamTtsModel()}\``,
      `- **Total Logged Calls:** ${telemetry.length} (${telemetry.filter((t) => t.ok).length} ok, ${telemetry.filter((t) => !t.ok).length} failed, ${telemetry.filter((t) => t.fallback_used).length} fallbacks)`,
      ``,
      `## Per-Capability Latency & Reliability`,
      ``,
      `| Capability | Model | Calls | Success % | Fallbacks | Avg ms | p50 ms | p95 ms |`,
      `| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |`,
      ...(summary.length > 0
        ? summary.map(
            (s) =>
              `| \`${s.capability}\` | \`${s.lastModel}\` | ${s.total} | ${s.successRate}% | ${s.fallbacks} | ${s.avgLatencyMs} | ${s.p50LatencyMs} | ${s.p95LatencyMs} |`
          )
        : [`| _(no live API calls logged yet)_ | — | 0 | — | 0 | — | — | — |`]),
      ``,
      `## Tagged Human Quality Feedback (${feedback.length})`,
      ``,
      ...(feedback.length > 0
        ? feedback.map(
            (f) =>
              `- **${f.rating === 1 ? "👍" : "👎"} \`${f.capability}\`**${f.tag ? ` [${f.tag}]` : ""}${f.model ? ` (\`${f.model}\`)` : ""}${f.request_id ? ` · req:\`${f.request_id}\`` : ""}${f.comment ? ` — ${f.comment}` : ""}`
          )
        : [`_No tester ratings submitted yet._`]),
      ``,
      `## Recent Failing or Fallback Requests`,
      ``,
      ...(() => {
        const notable = telemetry
          .filter((t) => !t.ok || t.fallback_used)
          .slice(0, 20);
        if (notable.length === 0) return [`_None recorded._`];
        return notable.map(
          (t) =>
            `- \`${t.capability}\` · \`${t.model}\` · HTTP ${t.http_status ?? "ERR"} · ${t.latency_ms}ms · fallback=${t.fallback_used} · code=\`${t.error_code ?? "ok"}\` · req=\`${t.request_id ?? "n/a"}\``
        );
      })(),
      ``,
    ];

    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="aasaan-sarvam-beta-report.md"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
