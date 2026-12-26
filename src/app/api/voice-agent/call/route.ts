import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { requireSession } from "@/lib/auth";
import { getMachineById } from "@/lib/db";
import { env } from "@/lib/env";
import {
  getVoiceAgentConfig,
  placeConsentedOutboundCall,
} from "@/lib/sarvam/voice-agents";

const CallRequestSchema = z.object({
  machine_id: z.string().min(1),
  fault_query: z.string().trim().min(2).max(500),
  recipient_phone: z
    .string()
    .trim()
    .regex(/^\+[1-9]\d{7,14}$/, "Use E.164 phone format (e.g. +919876543210)."),
  consent_confirmed: z.literal(true, {
    message: "You must confirm the technician consented to receive AI calls.",
  }),
  language: z.enum(["ta-IN", "hi-IN", "en-IN"]).default("ta-IN"),
});

export async function GET() {
  await requireSession();
  return NextResponse.json({
    configured: Boolean(getVoiceAgentConfig()),
    missing_env: [
      "SARVAM_VA_API_KEY",
      "SARVAM_VA_ORG_ID",
      "SARVAM_VA_WORKSPACE_ID",
      "SARVAM_VA_APP_ID",
      "SARVAM_VA_CONNECTION_ID",
      "SARVAM_VA_AGENT_PHONE",
      "SARVAM_VA_WEBHOOK_SECRET",
    ].filter((k) => !process.env[k]?.trim()),
  });
}

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json().catch(() => null);
    const parsed = CallRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid call request." },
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

    const cfg = getVoiceAgentConfig();
    if (!cfg) {
      return NextResponse.json(
        {
          error:
            "Voice Agents workspace credentials (SARVAM_VA_*) are not configured on this server yet. Add them to enable live outbound calls.",
          code: "VOICE_AGENTS_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    const origin =
      env.appUrl() || new URL(req.url).origin;
    const webhookUrl = cfg.webhookSecret
      ? `${origin}/api/voice-agent/webhook?token=${encodeURIComponent(cfg.webhookSecret)}`
      : `${origin}/api/voice-agent/webhook`;

    const languageName =
      parsed.data.language === "ta-IN"
        ? "Tamil"
        : parsed.data.language === "hi-IN"
          ? "Hindi"
          : "English";

    const result = await placeConsentedOutboundCall({
      recipientPhone: parsed.data.recipient_phone,
      consentGiven: parsed.data.consent_confirmed,
      workshopId: session.workshopId,
      machineId: machine.id,
      machineName: machine.name,
      faultQuery: parsed.data.fault_query,
      languageName,
      webhookUrl,
    });

    return NextResponse.json(
      { ok: true, attempt_id: result.attemptId },
      { status: 202 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
