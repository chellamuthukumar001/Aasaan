import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole, requireSession } from "@/lib/auth";
import { getWorkshopSettings, upsertWorkshopSettings } from "@/lib/db";
import { UpdateWorkshopSettingsSchema } from "@/lib/schemas";

export async function GET() {
  try {
    const session = await requireSession();
    const settings = await getWorkshopSettings(session.workshopId);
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

    const settings = await upsertWorkshopSettings({
      workshopId: session.workshopId,
      downtimeRatePerHour: parsed.data.downtime_rate_per_hour,
      currencySymbol: parsed.data.currency_symbol,
      updatedBy: session.userId,
    });
    return NextResponse.json({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}
