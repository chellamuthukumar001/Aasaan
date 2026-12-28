import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { getWorkshopSettings } from "@/lib/db";
import { buildWeeklyDigest } from "@/lib/digest";
import { env } from "@/lib/env";
import { sendWatiTextMessage } from "@/lib/wati";

export async function GET() {
  try {
    const session = await requireRole(["owner", "technician"]);
    const digest = await buildWeeklyDigest(session.workshopId);
    const settings = await getWorkshopSettings(session.workshopId);
    return NextResponse.json({
      digest,
      recipient: settings.digest_recipient || null,
      emailConfigured: Boolean(env.resendApiKey()),
      watiConfigured: env.isWatiConfigured(),
      watiSandboxMode: env.watiSandboxMode(),
      whatsappConfigured: env.isWatiConfigured() || env.isWhatsappConfigured(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const cronHeader = req.headers.get("authorization") || "";
    const isCron =
      Boolean(env.cronSecret()) &&
      cronHeader === `Bearer ${env.cronSecret()}`;

    let workshopId = "";
    if (!isCron) {
      const session = await requireRole(["owner"]);
      workshopId = session.workshopId;
    } else {
      const body = (await req.json().catch(() => ({}))) as { workshop_id?: string };
      if (!body.workshop_id) {
        return NextResponse.json({ error: "workshop_id required for cron." }, { status: 400 });
      }
      workshopId = body.workshop_id;
    }

    const digest = await buildWeeklyDigest(workshopId);
    const settings = await getWorkshopSettings(workshopId);
    const recipient = settings.digest_recipient?.trim();

    if (!recipient) {
      return NextResponse.json(
        { error: "Set a digest recipient email or phone in Settings first." },
        { status: 400 }
      );
    }

    if (recipient.includes("@")) {
      if (!env.resendApiKey()) {
        return NextResponse.json(
          {
            error:
              "Email delivery is not configured (set RESEND_API_KEY). Preview summary is ready to copy or share on WhatsApp.",
            digest,
          },
          { status: 503 }
        );
      }
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.resendApiKey()}`,
        },
        body: JSON.stringify({
          from: env.resendFrom(),
          to: [recipient],
          subject: "Aasaan Weekly Workshop Digest",
          text: digest.textSummary,
        }),
      });
      if (!resp.ok) {
        return NextResponse.json(
          { error: `Email send failed (${resp.status}).` },
          { status: 502 }
        );
      }
      return NextResponse.json({ sent: true, channel: "email", digest });
    }

    // Prefer Wati ext v3 API when configured!
    if (env.isWatiConfigured()) {
      const sent = await sendWatiTextMessage({
        target: recipient,
        text: digest.textSummary,
      });
      if (!sent.ok) {
        return NextResponse.json(
          { error: sent.error || `Wati send failed (${sent.status}).`, digest },
          { status: 502 }
        );
      }
      return NextResponse.json({
        sent: true,
        channel: "wati",
        target: sent.target,
        digest,
      });
    }

    // Fallback: Meta WhatsApp Cloud API delivery when configured
    if (!env.isWhatsappConfigured()) {
      return NextResponse.json(
        {
          error:
            "Neither WATI_API_KEY nor Meta WhatsApp Cloud API is configured. Use the Share via WhatsApp button to send manually.",
          digest,
        },
        { status: 503 }
      );
    }
    const cleanPhone = recipient.replace(/[^\d]/g, "");
    const waResp = await fetch(
      `https://graph.facebook.com/v20.0/${env.whatsappPhoneNumberId()}/messages`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.whatsappToken()}`,
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: cleanPhone,
          type: "text",
          text: { body: digest.textSummary },
        }),
      }
    );
    if (!waResp.ok) {
      return NextResponse.json(
        { error: `WhatsApp send failed (${waResp.status}).` },
        { status: 502 }
      );
    }
    return NextResponse.json({ sent: true, channel: "whatsapp", digest });
  } catch (err) {
    return handleApiError(err);
  }
}
