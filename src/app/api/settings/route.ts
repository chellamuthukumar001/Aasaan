import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole, requireSession } from "@/lib/auth";
import { getWorkshopSettings } from "@/lib/db";
import { appendAuditLog, updateExtendedSettings } from "@/lib/db-v4";
import { UpdateWorkshopSettingsSchema } from "@/lib/schemas";

export async function GET() {
  try {
    const session = await requireSession();
    const settings = await getWorkshopSettings(session.workshopId);
    // Never expose webhook_secret value to workers
    if (session.role !== "owner") {
      const { webhook_secret: _secret, ...safe } = settings;
      void _secret;
      return NextResponse.json({ settings: safe });
    }
    return NextResponse.json({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const session = await requireRole(["owner"]);
    const body = await req.json().catch(() => null);
    const parsed = UpdateWorkshopSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid settings." },
        { status: 400 }
      );
    }

    const patch: Record<string, unknown> = {
      downtime_rate_per_hour: parsed.data.downtime_rate_per_hour,
      currency_symbol: parsed.data.currency_symbol,
    };
    if (parsed.data.brand_name !== undefined) patch.brand_name = parsed.data.brand_name;
    if (parsed.data.brand_primary_color !== undefined)
      patch.brand_primary_color = parsed.data.brand_primary_color;
    if (parsed.data.brand_accent_color !== undefined)
      patch.brand_accent_color = parsed.data.brand_accent_color;
    if (parsed.data.brand_logo_url !== undefined)
      patch.brand_logo_url = parsed.data.brand_logo_url;
    if (parsed.data.digest_recipient !== undefined)
      patch.digest_recipient = parsed.data.digest_recipient;
    if (parsed.data.webhook_url !== undefined)
      patch.webhook_url = parsed.data.webhook_url || null;
    if (parsed.data.webhook_secret !== undefined)
      patch.webhook_secret = parsed.data.webhook_secret;
    if (parsed.data.baseline_mttr_minutes !== undefined)
      patch.baseline_mttr_minutes = parsed.data.baseline_mttr_minutes;

    const settings = await updateExtendedSettings(session.workshopId, patch);
    await appendAuditLog({
      workshopId: session.workshopId,
      actor: session,
      action: "settings.updated",
      targetType: "workshop_settings",
      targetId: session.workshopId,
    });
    return NextResponse.json({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}
