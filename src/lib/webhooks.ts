import crypto from "crypto";
import { getWorkshopSettings } from "./db";
import { logWebhookDelivery } from "./db-v4";

export type OutboundEventType =
  | "repair.approved"
  | "part.low_stock"
  | "fault.escalated"
  | "pm.overdue"
  | "test.ping";

export async function dispatchWorkshopWebhook(params: {
  workshopId: string;
  eventType: OutboundEventType;
  payload: Record<string, unknown>;
}): Promise<{ dispatched: boolean; ok: boolean; status: number | null; error?: string }> {
  const settings = await getWorkshopSettings(params.workshopId);
  const targetUrl = settings.webhook_url?.trim();
  if (!targetUrl) {
    return { dispatched: false, ok: false, status: null, error: "No webhook URL configured." };
  }

  const body = JSON.stringify({
    event: params.eventType,
    workshop_id: params.workshopId,
    timestamp: new Date().toISOString(),
    data: params.payload,
  });

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Aasaan-Event": params.eventType,
  };
  if (settings.webhook_secret) {
    const sig = crypto
      .createHmac("sha256", settings.webhook_secret)
      .update(body)
      .digest("hex");
    headers["X-Aasaan-Signature"] = `sha256=${sig}`;
  }

  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 5000);
    const resp = await fetch(targetUrl, {
      method: "POST",
      headers,
      body,
      signal: ctrl.signal,
    });
    clearTimeout(t);
    await logWebhookDelivery({
      workshop_id: params.workshopId,
      event_type: params.eventType,
      target_url: targetUrl,
      http_status: resp.status,
      ok: resp.ok,
      error_text: resp.ok ? null : `HTTP ${resp.status}`,
      payload: params.payload,
    });
    return { dispatched: true, ok: resp.ok, status: resp.status };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Webhook delivery failed.";
    await logWebhookDelivery({
      workshop_id: params.workshopId,
      event_type: params.eventType,
      target_url: targetUrl,
      http_status: null,
      ok: false,
      error_text: msg,
      payload: params.payload,
    });
    return { dispatched: true, ok: false, status: null, error: msg };
  }
}
