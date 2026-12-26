import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import {
  createRepair,
  getMachineById,
  listUsersInWorkshop,
} from "@/lib/db";
import { extractRepairFromTranscript } from "@/lib/sarvam/extract";
import { logSarvamTelemetry } from "@/lib/telemetry";

// Matches official Sarvam Instant Outbound Webhook Payload
// (https://docs.sarvam.ai/api-reference/instant-outbound/webhook-payload.md)
const WebhookSchema = z.object({
  attempt_id: z.string(),
  status: z.enum(["connected", "no_answer", "busy", "failed"]),
  duration: z.number().nullable().optional(),
  interaction_id: z.string().nullable().optional(),
  webhook_config: z
    .object({
      url: z.string().optional(),
      metadata: z
        .object({
          workshop_id: z.string(),
          machine_id: z.string(),
          fault_query: z.string().optional(),
        })
        .nullable()
        .optional(),
    })
    .nullable()
    .optional(),
  interaction_transcript: z
    .array(
      z.object({
        role: z.string(),
        en_text: z.string(),
      })
    )
    .nullable()
    .optional(),
});

function verifyWebhookToken(reqUrl: string): boolean {
  const expected = process.env.SARVAM_VA_WEBHOOK_SECRET?.trim();
  if (!expected) return false;
  const provided = new URL(reqUrl).searchParams.get("token") || "";
  if (!provided || provided.length !== expected.length) return false;
  try {
    return crypto.timingSafeEqual(
      Buffer.from(provided, "utf8"),
      Buffer.from(expected, "utf8")
    );
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  try {
    if (!verifyWebhookToken(req.url)) {
      return NextResponse.json({ error: "Unauthorized webhook." }, { status: 401 });
    }

    const body = await req.json().catch(() => null);
    const parsed = WebhookSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
    }

    const { status, interaction_transcript, webhook_config, attempt_id } =
      parsed.data;
    const meta = webhook_config?.metadata;

    if (
      status !== "connected" ||
      !meta?.workshop_id ||
      !meta?.machine_id ||
      !interaction_transcript?.length
    ) {
      return NextResponse.json({ ok: true, saved: false, reason: status });
    }

    const machine = await getMachineById(meta.workshop_id, meta.machine_id);
    if (!machine) {
      return NextResponse.json({ error: "Unknown workshop/machine." }, { status: 404 });
    }

    const techAnswer = interaction_transcript
      .filter((t) => t.role === "user")
      .map((t) => t.en_text.trim())
      .filter(Boolean)
      .join(" ");

    if (!techAnswer) {
      return NextResponse.json({ ok: true, saved: false, reason: "empty_user_turns" });
    }

    const users = await listUsersInWorkshop(meta.workshop_id);
    const techUser =
      users.find((u) => u.role === "technician") || users[0];
    if (!techUser) {
      return NextResponse.json({ error: "No user found in workshop." }, { status: 404 });
    }

    const fullTranscript = [
      meta.fault_query ? `Fault reported: ${meta.fault_query}.` : null,
      `Senior technician call answer: ${techAnswer}`,
    ]
      .filter(Boolean)
      .join(" ");

    const ext = await extractRepairFromTranscript({
      transcript: fullTranscript,
      language: "en-IN",
      machineNames: [machine.name],
      selectedMachineName: machine.name,
      onTelemetry: (ev) => logSarvamTelemetry(meta.workshop_id, ev),
    });

    const repair = await createRepair({
      workshopId: meta.workshop_id,
      machineId: machine.id,
      symptom: ext.extraction?.symptom || meta.fault_query || null,
      cause: ext.extraction?.cause || null,
      fix: ext.extraction?.fix || techAnswer,
      parts: ext.extraction?.parts || [],
      downtimeMinutes: ext.extraction?.downtime_minutes ?? null,
      language: "en-IN",
      transcript: fullTranscript,
      audioPath: null,
      audioMime: null,
      technicianId: techUser.id,
      technicianName: `Voice Agent (${attempt_id.slice(0, 6)})`,
      status: "pending", // ALWAYS pending — requires owner approval!
      consentGiven: true,
    });

    return NextResponse.json({ ok: true, saved: true, repair_id: repair.id });
  } catch (err) {
    return handleApiError(err);
  }
}
