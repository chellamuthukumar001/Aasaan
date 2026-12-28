import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { listWebhookDeliveries } from "@/lib/db-v4";
import { dispatchWorkshopWebhook } from "@/lib/webhooks";

export async function GET() {
  try {
    const session = await requireRole(["owner"]);
    const deliveries = await listWebhookDeliveries(session.workshopId);
    return NextResponse.json({ deliveries });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST() {
  try {
    const session = await requireRole(["owner"]);
    const res = await dispatchWorkshopWebhook({
      workshopId: session.workshopId,
      eventType: "test.ping",
      payload: { workshop_code: session.workshopCode, message: "Aasaan webhook test OK" },
    });
    return NextResponse.json(res, { status: res.dispatched ? 200 : 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
