import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { PLAN_CATALOG } from "@/lib/billing";
import { createBillingRecord } from "@/lib/db-v4";
import { env } from "@/lib/env";

const CheckoutSchema = z.object({
  plan_tier: z.enum(["starter", "growth", "oem"]),
});

export async function POST(req: Request) {
  try {
    const session = await requireRole(["owner"]);
    const body = await req.json().catch(() => null);
    const parsed = CheckoutSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid plan selection." }, { status: 400 });
    }
    const plan = PLAN_CATALOG[parsed.data.plan_tier];
    if (!env.isRazorpayConfigured()) {
      return NextResponse.json(
        {
          error:
            "Razorpay billing is not configured yet. Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and RAZORPAY_WEBHOOK_SECRET in your server environment.",
          plan,
        },
        { status: 503 }
      );
    }

    const auth = Buffer.from(`${env.razorpayKeyId()}:${env.razorpayKeySecret()}`).toString("base64");
    const orderResp = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify({
        amount: plan.priceInrMonthly * 100,
        currency: "INR",
        receipt: `aasaan_${session.workshopCode}_${Date.now()}`,
        notes: { workshop_id: session.workshopId, plan_tier: plan.tier },
      }),
    });
    if (!orderResp.ok) {
      return NextResponse.json({ error: "Could not create Razorpay order." }, { status: 502 });
    }
    const order = (await orderResp.json()) as { id: string };
    const record = await createBillingRecord({
      workshop_id: session.workshopId,
      plan_tier: plan.tier,
      amount_inr: plan.priceInrMonthly,
      status: "created",
      provider_order_id: order.id,
      provider_payment_id: null,
    });
    return NextResponse.json({ order_id: order.id, amount_inr: plan.priceInrMonthly, record });
  } catch (err) {
    return handleApiError(err);
  }
}
