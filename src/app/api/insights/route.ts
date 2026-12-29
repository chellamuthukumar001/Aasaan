import { NextResponse } from "next/server";
import {
  computeDowntimeCosts,
  computeExpertGaps,
  computeRepeatFaultAlerts,
  computeRoiMetrics,
} from "@/lib/analytics";
import { handleApiError } from "@/lib/api-utils";
import { requireSession } from "@/lib/auth";
import {
  getWorkshopSettings,
  listMachines,
  listRepairs,
} from "@/lib/db";

export async function GET() {
  try {
    const session = await requireSession();
    const [machines, repairs, settings] = await Promise.all([
      listMachines(session.workshopId),
      listRepairs({ workshopId: session.workshopId }),
      getWorkshopSettings(session.workshopId),
    ]);

    const repeatFaults = computeRepeatFaultAlerts(machines, repairs);
    const expertGaps = computeExpertGaps(machines, repairs);
    const downtime = computeDowntimeCosts(
      machines,
      repairs,
      Number(settings.downtime_rate_per_hour)
    );
    const roi = computeRoiMetrics(
      repairs,
      Number(settings.downtime_rate_per_hour),
      Number(settings.baseline_mttr_minutes || 95)
    );

    const singleExpertCount = expertGaps.filter(
      (g) => g.risk_level === "critical"
    ).length;

    return NextResponse.json({
      settings,
      summary: {
        repeatFaultCount: repeatFaults.length,
        singleExpertMachines: singleExpertCount,
        totalDowntimeMinutes: downtime.totalMinutes,
        totalDowntimeCost: downtime.totalCost,
        currencySymbol: settings.currency_symbol || "₹",
      },
      roi,
      repeatFaults,
      expertGaps,
      downtimeCosts: downtime.items,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
