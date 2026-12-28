import crypto from "crypto";
import { NextResponse } from "next/server";
import { env } from "@/lib/env";

// #2 WhatsApp Business Cloud API Webhook (Meta Graph API)
// Configure env vars: WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_VERIFY_TOKEN, WHATSAPP_APP_SECRET

export async function GET(req: Request) {
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  const expected = env.whatsappVerifyToken();
  if (!expected) {
    return NextResponse.json(
      { error: "WhatsApp webhook not configured (set WHATSAPP_VERIFY_TOKEN)." },
      { status: 503 }
    );
  }
  if (mode === "subscribe" && token === expected && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ error: "Verification failed." }, { status: 403 });
}

export async function POST(req: Request) {
  const rawBody = await req.text();
  const appSecret = env.whatsappAppSecret();
  if (!env.isWhatsappConfigured()) {
    return NextResponse.json(
      {
        error:
          "WhatsApp Business API is not configured yet. Set WHATSAPP_ACCESS_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_VERIFY_TOKEN, and WHATSAPP_APP_SECRET.",
      },
      { status: 503 }
    );
  }

  // Verify Meta X-Hub-Signature-256 HMAC when app secret is set
  if (appSecret) {
    const headerSig = req.headers.get("x-hub-signature-256") || "";
    const expected =
      "sha256=" +
      crypto.createHmac("sha256", appSecret).update(rawBody).digest("hex");
    try {
      const a = Buffer.from(headerSig, "utf8");
      const b = Buffer.from(expected, "utf8");
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
      }
    } catch {
      return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
    }
  }

  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  // Extract incoming message metadata for ack (text, audio voice note, image, or button reply)
  const entries = (payload.entry as Array<{ changes?: Array<{ value?: { messages?: Array<{ from?: string; type?: string }> } }> }>) || [];
  const messageCount = entries.reduce(
    (sum, e) =>
      sum +
      (e.changes || []).reduce(
        (cs, c) => cs + (c.value?.messages?.length || 0),
        0
      ),
    0
  );

  return NextResponse.json({
    ok: true,
    received_messages: messageCount,
    note: "Verified WhatsApp webhook event accepted. Connect workshop phone mapping in /settings to auto-reply.",
  });
}
