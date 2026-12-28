import crypto from "crypto";
import { NextResponse } from "next/server";
import {
  findWorkshopByCode,
  listMachines,
  listRepairs,
  listUsersInWorkshop,
  updateRepairStatus,
} from "@/lib/db";
import { env } from "@/lib/env";
import { NO_FIX_FALLBACK_TEXT, SAFETY_BANNER_TEXT } from "@/lib/languages";
import { canAccessFullRepair, getDangerContactName, getDangerWarning } from "@/lib/safety";
import { scoreRepairsWithPrism } from "@/lib/sarvam/prism";
import { translateText } from "@/lib/sarvam/translate";
import { sendWatiTextMessage } from "@/lib/wati";

// #2 WhatsApp Bot Webhook — supports Wati (ext v3) AND Meta Cloud API verification.
// Wati env vars: WATI_API_KEY, WATI_BASE_URL, WATI_SANDBOX_MODE, WATI_WEBHOOK_SECRET (optional), WATI_DEFAULT_WORKSHOP_CODE.

export async function GET(req: Request) {
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  if (mode === "subscribe") {
    const expected = env.whatsappVerifyToken();
    if (!expected) {
      return NextResponse.json(
        { error: "Meta webhook verify token not set (WHATSAPP_VERIFY_TOKEN)." },
        { status: 503 }
      );
    }
    if (token === expected && challenge) {
      return new NextResponse(challenge, { status: 200 });
    }
    return NextResponse.json({ error: "Verification failed." }, { status: 403 });
  }

  return NextResponse.json({
    ok: true,
    provider: env.isWatiConfigured() ? "wati" : env.isWhatsappConfigured() ? "meta" : "unconfigured",
    watiConfigured: env.isWatiConfigured(),
    metaConfigured: env.isWhatsappConfigured(),
    sandboxMode: env.watiSandboxMode(),
  });
}

function isWatiPayload(body: Record<string, unknown>): boolean {
  return Boolean(
    typeof body.waId === "string" ||
      typeof body.senderPhone === "string" ||
      typeof body.eventType === "string" ||
      (typeof body.text === "string" && !body.entry)
  );
}

export async function POST(req: Request) {
  const rawBody = await req.text();
  let payload: Record<string, unknown> = {};
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  // --- Branch A: Wati Incoming Message Webhook (real two-way Aasaan bot!) ---
  if (isWatiPayload(payload)) {
    const url = new URL(req.url);
    const expectedSecret = env.watiWebhookSecret();
    if (expectedSecret) {
      const provided =
        req.headers.get("x-wati-secret") ||
        req.headers.get("x-webhook-secret") ||
        url.searchParams.get("token") ||
        "";
      if (provided !== expectedSecret) {
        return NextResponse.json({ error: "Invalid Wati webhook secret." }, { status: 401 });
      }
    }

    if (!env.isWatiConfigured()) {
      return NextResponse.json(
        { error: "WATI_API_KEY is not configured on the server." },
        { status: 503 }
      );
    }

    // Ignore outbound echoes / non-message status events
    const eventType = String(payload.eventType || payload.type || "").toLowerCase();
    if (payload.owner === true || (eventType && !eventType.includes("message") && !payload.text)) {
      return NextResponse.json({ ok: true, ignored: true });
    }

    const rawSender = String(
      payload.waId || payload.senderPhone || payload.from || payload.target || ""
    ).trim();
    const rawText = String(
      payload.text || payload.message || (payload.data as { text?: string } | undefined)?.text || ""
    ).trim();

    if (!rawSender || !rawText) {
      return NextResponse.json({ ok: true, ignored: true, reason: "no_text_or_sender" });
    }

    const workshopCode = env.watiDefaultWorkshopCode();
    const workshop = await findWorkshopByCode(workshopCode);
    if (!workshop) {
      return NextResponse.json({ ok: false, error: `Workshop ${workshopCode} not found.` }, { status: 404 });
    }

    // Identify sender role by phone number match (defaults to restricted worker if unknown!)
    const senderDigits = rawSender.replace(/[^\d]/g, "");
    const users = await listUsersInWorkshop(workshop.id);
    const matchedUser = users.find(
      (u) => u.phone && u.phone.replace(/[^\d]/g, "").endsWith(senderDigits.slice(-10))
    );
    const role = matchedUser?.role || "worker";
    const userId = matchedUser?.id || "wa-guest";

    // Owner command: "APPROVE FIX-1234" or "REJECT FIX-1234"
    const cmdMatch = rawText.match(/^(approve|reject)\s+(FIX-\d+)$/i);
    if (cmdMatch) {
      if (role !== "owner") {
        await sendWatiTextMessage({
          target: rawSender,
          text: "Only the workshop owner's registered phone can approve or reject repairs.",
        });
        return NextResponse.json({ ok: true, command: "denied" });
      }
      const action = cmdMatch[1].toLowerCase() === "approve" ? "approved" : "rejected";
      const code = cmdMatch[2].toUpperCase();
      const allRepairs = await listRepairs({ workshopId: workshop.id });
      const rec = allRepairs.find((r) => r.record_code.toUpperCase() === code);
      if (!rec) {
        await sendWatiTextMessage({ target: rawSender, text: `Repair ${code} not found in ${workshop.code}.` });
        return NextResponse.json({ ok: true, command: "not_found" });
      }
      await updateRepairStatus({
        workshopId: workshop.id,
        repairId: rec.id,
        status: action,
        reviewerId: userId,
      });
      await sendWatiTextMessage({
        target: rawSender,
        text: `${code} marked *${action.toUpperCase()}*.`,
      });
      return NextResponse.json({ ok: true, command: action, record_code: code });
    }

    // Fault query: match against approved repairs via Sarvam Prism (never invents steps!)
    const [approved, machines] = await Promise.all([
      listRepairs({ workshopId: workshop.id, status: "approved" }),
      listMachines(workshop.id),
    ]);
    if (approved.length === 0) {
      await sendWatiTextMessage({
        target: rawSender,
        text: `⚠️ ${SAFETY_BANNER_TEXT}\n\n${NO_FIX_FALLBACK_TEXT}`,
      });
      return NextResponse.json({ ok: true, matched: false });
    }

    const prism = await scoreRepairsWithPrism({
      query: rawText,
      queryLanguage: "en-IN",
      machineName: machines.map((m) => m.name).join(" / ") || "Workshop Machine",
      candidates: approved.slice(0, 12).map((r) => ({
        record_code: r.record_code,
        symptom: r.symptom,
        cause: r.cause,
        fix: r.fix,
        parts: r.parts,
        language: r.language,
        transcript: r.transcript,
      })),
    });

    const top = !prism.uncertain ? prism.matches[0] : null;
    const repair = top ? approved.find((r) => r.record_code === top.record_id) : null;

    if (!repair) {
      await sendWatiTextMessage({
        target: rawSender,
        text: `⚠️ ${SAFETY_BANNER_TEXT}\n\n${NO_FIX_FALLBACK_TEXT}`,
      });
      return NextResponse.json({ ok: true, matched: false });
    }

    // SERVER-ENFORCED DANGER STOP over WhatsApp too!
    if (!canAccessFullRepair({ userId, role }, repair)) {
      const contact = getDangerContactName(repair);
      const phone = repair.danger_contact_phone ? ` (${repair.danger_contact_phone})` : "";
      await sendWatiTextMessage({
        target: rawSender,
        text: `🛑 *DANGER STOP (${repair.record_code})*\n\n${getDangerWarning(repair)}\n\nCall: *${contact}*${phone}`,
      });
      return NextResponse.json({ ok: true, matched: true, danger_blocked: true });
    }

    const isHindi = /[\u0900-\u097F]/.test(rawText);
    const targetLang = isHindi ? "hi-IN" : "en-IN";
    let fixText = repair.fix || repair.symptom || "";
    if (repair.language !== targetLang && fixText && env.sarvamApiKey()) {
      try {
        fixText = await translateText({
          text: fixText,
          sourceLang: repair.language as "ta-IN" | "hi-IN" | "en-IN",
          targetLang,
          preserveTerms: [repair.machine_name || "", ...repair.parts].filter(Boolean),
        });
      } catch {
        // Fallback safely to original approved text
      }
    }

    const reply = [
      `⚠️ ${SAFETY_BANNER_TEXT}`,
      ``,
      `✅ *${repair.record_code}* — ${repair.machine_name || "Machine"}`,
      `*Fix:* ${fixText}`,
      repair.parts.length > 0 ? `*Parts:* ${repair.parts.join(", ")}` : null,
      `*Expert:* ${repair.technician_name}`,
    ]
      .filter(Boolean)
      .join("\n");

    const sent = await sendWatiTextMessage({ target: rawSender, text: reply });
    return NextResponse.json({
      ok: sent.ok,
      provider: "wati",
      matched: true,
      record_code: repair.record_code,
      sent_status: sent.status,
    });
  }

  // --- Branch B: Meta Cloud API Webhook ---
  const appSecret = env.whatsappAppSecret();
  if (!env.isWhatsappConfigured()) {
    return NextResponse.json(
      {
        error:
          "Neither WATI_API_KEY nor Meta WhatsApp Cloud API credentials are configured yet.",
      },
      { status: 503 }
    );
  }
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
  return NextResponse.json({ ok: true, provider: "meta" });
}
