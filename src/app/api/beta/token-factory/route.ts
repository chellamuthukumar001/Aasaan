import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import {
  callTokenFactoryChatJson,
  listTokenFactoryModels,
} from "@/lib/sarvam/token-factory";
import { logSarvamTelemetry } from "@/lib/telemetry";

const BenchmarkSchema = z.object({
  model: z.string().trim().min(2).max(80),
  sample_note: z
    .string()
    .trim()
    .min(5)
    .max(1000)
    .default(
      "CNC Spindle Mill #1 making grinding noise. Replaced 6205 bearing and cleaned coolant filter. Power isolated first. Took 45 minutes."
    ),
});

export async function GET() {
  try {
    await requireRole(["owner", "technician"]);
    const models = await listTokenFactoryModels();
    return NextResponse.json({
      endpoint: "https://api.sarvam.ai/v2",
      models,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const session = await requireRole(["owner", "technician"]);
    const body = await req.json().catch(() => null);
    const parsed = BenchmarkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid benchmark input." },
        { status: 400 }
      );
    }

    const available = await listTokenFactoryModels();
    const target = available.find(
      (m) =>
        m.id === parsed.data.model &&
        m.type === "chat" &&
        m.access === "standard"
    );
    if (!target) {
      return NextResponse.json(
        { error: "Select a serverless chat model from Token Factory." },
        { status: 400 }
      );
    }

    const result = await callTokenFactoryChatJson({
      model: target.id,
      capability: "extract",
      temperature: 0,
      maxTokens: 400,
      system:
        "Extract workshop repair JSON with keys: symptom (string|null), cause (string|null), fix (string|null), parts (string[]), downtime_minutes (number|null). Return valid JSON only. Never invent unspoken steps.",
      user: `Technician note:\n${parsed.data.sample_note}`,
      meta: { source: "token_factory_bench" },
      onTelemetry: (ev) => logSarvamTelemetry(session.workshopId, ev),
    });

    return NextResponse.json({
      model: result.model,
      requestId: result.requestId,
      latencyMs: result.latencyMs,
      content: result.content,
      pricingInputInr: target.pricingInputInr,
      pricingOutputInr: target.pricingOutputInr,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
