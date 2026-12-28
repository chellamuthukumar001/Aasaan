import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requireRole } from "@/lib/auth";
import { PLAN_CATALOG } from "@/lib/billing";
import { getWorkshopSettings, listMachines } from "@/lib/db";
import { getMonthlyApiUsage, listBillingRecords } from "@/lib/db-v4";
import { env } from "@/lib/env";

export async function GET() {
  try {
    const session = await requireRole(["owner"]);
    const [settings, machines, apiUsage, invoices] = await Promise.all([
      getWorkshopSettings(session.workshopId),
      listMachines(session.workshopId),
      getMonthlyApiUsage(session.workshopId),
      listBillingRecords(session.workshopId),
    ]);
    const currentTier = settings.plan_tier || "starter";
    return NextResponse.json({
      plans: Object.values(PLAN_CATALOG),
      currentTier,
      maxMachines: settings.max_machines || PLAN_CATALOG[currentTier].maxMachines,
      usedMachines: machines.length,
      monthlyApiQuota: settings.monthly_api_quota || PLAN_CATALOG[currentTier].monthlyApiQuota,
      apiUsage,
      razorpayConfigured: env.isRazorpayConfigured(),
      invoices,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
