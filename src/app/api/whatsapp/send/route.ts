import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { appendAuditLog } from "@/lib/db-v4";
import { sendWatiTextMessage } from "@/lib/wati";

const SendSchema = z.object({
  phone: z.string().trim().min(6).max(40),
  text: z.string().trim().min(1).max(2000),
  sandbox: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const session = await requireRole(["owner"]);
    const body = await req.json().catch(() => null);
    const parsed = SendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Enter a valid phone number and message." },
        { status: 400 }
      );
    }

    const result = await sendWatiTextMessage({
      target: parsed.data.phone,
      text: parsed.data.text,
      sandbox: parsed.data.sandbox,
    });

    await appendAuditLog({
      workshopId: session.workshopId,
      actor: session,
      action: result.ok ? "whatsapp.wati_sent" : "whatsapp.wati_failed",
      targetType: "whatsapp",
      targetId: result.target,
      details: { status: result.status },
    });

    if (!result.ok) {
      return NextResponse.json(
        { error: result.error || "Could not send WhatsApp message via Wati.", status: result.status },
        { status: result.status === 503 ? 503 : 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      provider: "wati",
      target: result.target,
      status: result.status,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
