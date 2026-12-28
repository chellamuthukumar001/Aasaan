import {
  computeDowntimeCosts,
  computeExpertGaps,
  computeRepeatFaultAlerts,
  mergeSparePartsInventory,
} from "./analytics";
import {
  getWorkshopSettings,
  listMachines,
  listRepairs,
  listSpareParts,
} from "./db";

export interface WeeklyDigest {
  workshopId: string;
  generatedAt: string;
  currencySymbol: string;
  repairsSaved7d: number;
  approvedTotal: number;
  pendingTotal: number;
  totalDowntimeMinutes: number;
  estimatedDowntimeCost: number;
  repeatFaults: Array<{ machine: string; fault: string; count: number }>;
  lowStockParts: Array<{ name: string; quantity: number; minStock: number }>;
  soleExpertMachines: Array<{ machine: string; soleExpert: string }>;
  textSummary: string;
}

export async function buildWeeklyDigest(workshopId: string): Promise<WeeklyDigest> {
  const [machines, repairs, parts, settings] = await Promise.all([
    listMachines(workshopId),
    listRepairs({ workshopId }),
    listSpareParts(workshopId),
    getWorkshopSettings(workshopId),
  ]);

  const approved = repairs.filter((r) => r.status === "approved");
  const pending = repairs.filter((r) => r.status === "pending");
  const weekAgo = Date.now() - 7 * 86400_000;
  const repairsSaved7d = repairs.filter(
    (r) => new Date(r.created_at).getTime() >= weekAgo
  ).length;

  const dt = computeDowntimeCosts(machines, approved, settings.downtime_rate_per_hour);
  const repeats = computeRepeatFaultAlerts(machines, approved);
  const gaps = computeExpertGaps(machines, approved).filter(
    (g) => g.risk_level === "critical" && g.sole_expert
  );
  const mergedParts = mergeSparePartsInventory(workshopId, machines, approved, parts);
  const lowStockParts = mergedParts
    .filter((p) => !p.in_stock || p.quantity <= p.min_stock)
    .slice(0, 8)
    .map((p) => ({ name: p.name, quantity: p.quantity, minStock: p.min_stock }));

  const sym = settings.currency_symbol || "₹";
  const lines = [
    `Aasaan Weekly Workshop Digest`,
    `• Fixes logged (last 7d): ${repairsSaved7d} (${approved.length} live, ${pending.length} pending approval)`,
    `• Downtime logged: ${dt.totalMinutes} min (~${sym}${dt.totalCost.toLocaleString("en-IN")})`,
    `• Repeat faults (3+ in 30d): ${repeats.length}`,
    `• Low/out-of-stock parts: ${lowStockParts.map((p) => p.name).join(", ") || "None"}`,
    `• Single-expert risk machines: ${gaps.map((g) => `${g.machine_name} (${g.sole_expert})`).join(", ") || "None"}`,
  ];

  return {
    workshopId,
    generatedAt: new Date().toISOString(),
    currencySymbol: sym,
    repairsSaved7d,
    approvedTotal: approved.length,
    pendingTotal: pending.length,
    totalDowntimeMinutes: dt.totalMinutes,
    estimatedDowntimeCost: dt.totalCost,
    repeatFaults: repeats.slice(0, 5).map((r) => ({
      machine: r.machine_name,
      fault: r.fault_label,
      count: r.occurrences_30d,
    })),
    lowStockParts,
    soleExpertMachines: gaps.slice(0, 5).map((g) => ({
      machine: g.machine_name,
      soleExpert: g.sole_expert || "Unknown",
    })),
    textSummary: lines.join("\n"),
  };
}
