import type {
  DowntimeCostItem,
  ExpertGapItem,
  Machine,
  RepairRecord,
  RepeatFaultAlert,
  SparePartRecord,
} from "./types";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export function normalizePartName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

function normalizeFaultKey(text: string | null): string {
  if (!text) return "";
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 5)
    .join(" ");
}

/**
 * Flags any machine that has had the same problem >= 3 times in the past 30 days.
 */
export function computeRepeatFaultAlerts(
  machines: Machine[],
  repairs: RepairRecord[],
  nowMs = Date.now()
): RepeatFaultAlert[] {
  const cutoff = nowMs - THIRTY_DAYS_MS;
  const machineMap = new Map(machines.map((m) => [m.id, m]));
  const buckets = new Map<
    string,
    {
      machineId: string;
      label: string;
      codes: string[];
      latestAt: string;
    }
  >();

  for (const r of repairs) {
    if (r.status === "rejected") continue;
    const ts = Date.parse(r.created_at);
    if (!Number.isFinite(ts) || ts < cutoff) continue;

    const faultSource = r.symptom || r.cause;
    const keyPart = normalizeFaultKey(faultSource);
    if (!keyPart) continue;

    const bucketKey = `${r.machine_id}::${keyPart}`;
    const existing = buckets.get(bucketKey);
    if (existing) {
      existing.codes.push(r.record_code);
      if (r.created_at > existing.latestAt) existing.latestAt = r.created_at;
    } else {
      buckets.set(bucketKey, {
        machineId: r.machine_id,
        label: (faultSource || "").trim().slice(0, 90),
        codes: [r.record_code],
        latestAt: r.created_at,
      });
    }
  }

  const alerts: RepeatFaultAlert[] = [];
  for (const b of buckets.values()) {
    if (b.codes.length >= 3) {
      const m = machineMap.get(b.machineId);
      alerts.push({
        machine_id: b.machineId,
        machine_name: m?.name || "Unknown Machine",
        qr_id: m?.qr_id || "",
        fault_label: b.label,
        occurrences_30d: b.codes.length,
        record_codes: b.codes,
        latest_at: b.latestAt,
      });
    }
  }

  return alerts.sort((a, b) => b.occurrences_30d - a.occurrences_30d);
}

/**
 * Expert Gap Report: identifies machines where only ONE technician knows how to fix it.
 */
export function computeExpertGaps(
  machines: Machine[],
  repairs: RepairRecord[]
): ExpertGapItem[] {
  const byMachine = new Map<string, RepairRecord[]>();
  for (const r of repairs) {
    if (r.status === "rejected") continue;
    const arr = byMachine.get(r.machine_id) || [];
    arr.push(r);
    byMachine.set(r.machine_id, arr);
  }

  return machines
    .map((m) => {
      const list = byMachine.get(m.id) || [];
      const techCounts = new Map<string, number>();
      for (const r of list) {
        const key = r.technician_name || r.technician_id;
        techCounts.set(key, (techCounts.get(key) || 0) + 1);
      }
      const technicians = Array.from(techCounts.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);

      const unique = technicians.length;
      const risk_level: ExpertGapItem["risk_level"] =
        unique === 1 ? "critical" : unique === 0 ? "no_data" : "healthy";

      return {
        machine_id: m.id,
        machine_name: m.name,
        qr_id: m.qr_id,
        repair_count: list.length,
        unique_technicians: unique,
        sole_expert: unique === 1 ? technicians[0].name : null,
        technicians,
        risk_level,
      };
    })
    .sort((a, b) => {
      const rank = { critical: 0, no_data: 1, healthy: 2 };
      if (rank[a.risk_level] !== rank[b.risk_level]) {
        return rank[a.risk_level] - rank[b.risk_level];
      }
      return b.repair_count - a.repair_count;
    });
}

/**
 * Estimates downtime money lost per machine from logged minutes and owner's hourly rate.
 */
export function computeDowntimeCosts(
  machines: Machine[],
  repairs: RepairRecord[],
  ratePerHour: number
): { items: DowntimeCostItem[]; totalMinutes: number; totalCost: number } {
  const safeRate = Math.max(0, Number.isFinite(ratePerHour) ? ratePerHour : 0);
  const byMachine = new Map<string, { mins: number; count: number }>();

  for (const r of repairs) {
    if (r.status === "rejected") continue;
    const prev = byMachine.get(r.machine_id) || { mins: 0, count: 0 };
    prev.mins += r.downtime_minutes || 0;
    prev.count += 1;
    byMachine.set(r.machine_id, prev);
  }

  let totalMinutes = 0;
  const items: DowntimeCostItem[] = machines
    .map((m) => {
      const stat = byMachine.get(m.id) || { mins: 0, count: 0 };
      totalMinutes += stat.mins;
      return {
        machine_id: m.id,
        machine_name: m.name,
        qr_id: m.qr_id,
        repair_count: stat.count,
        total_minutes: stat.mins,
        estimated_cost: Math.round((stat.mins / 60) * safeRate),
      };
    })
    .sort((a, b) => b.estimated_cost - a.estimated_cost);

  return {
    items,
    totalMinutes,
    totalCost: Math.round((totalMinutes / 60) * safeRate),
  };
}

/**
 * Merges parts extracted from workshop repairs with stored inventory stock status.
 */
export function mergeSparePartsInventory(
  workshopId: string,
  machines: Machine[],
  repairs: RepairRecord[],
  storedParts: SparePartRecord[]
): SparePartRecord[] {
  const machineNames = new Map(machines.map((m) => [m.id, m.name]));
  const map = new Map<string, SparePartRecord>();

  for (const p of storedParts) {
    map.set(p.normalized_name, {
      ...p,
      used_count: 0,
      machines_used: [],
      last_used_at: null,
    });
  }

  for (const r of repairs) {
    if (r.status === "rejected") continue;
    const mName = r.machine_name || machineNames.get(r.machine_id) || "Machine";
    for (const rawPart of r.parts || []) {
      const norm = normalizePartName(rawPart);
      if (!norm) continue;
      const existing = map.get(norm);
      if (existing) {
        existing.used_count = (existing.used_count || 0) + 1;
        if (!existing.machines_used?.includes(mName)) {
          existing.machines_used = [...(existing.machines_used || []), mName];
        }
        if (!existing.last_used_at || r.created_at > existing.last_used_at) {
          existing.last_used_at = r.created_at;
        }
      } else {
        map.set(norm, {
          id: `derived-${norm}`,
          workshop_id: workshopId,
          name: rawPart.trim(),
          normalized_name: norm,
          sku: null,
          in_stock: true,
          quantity: 1,
          min_stock: 1,
          unit_cost: null,
          notes: null,
          used_count: 1,
          machines_used: [mName],
          last_used_at: r.created_at,
          updated_at: r.created_at,
        });
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    // Out-of-stock parts float to the top so owners spot urgent reorders immediately
    if (a.in_stock !== b.in_stock) return a.in_stock ? 1 : -1;
    return (b.used_count || 0) - (a.used_count || 0);
  });
}

/**
 * #7 ROI & MTTR Calculator: compares current repair times against workshop baseline.
 */
export function computeRoiMetrics(
  repairs: RepairRecord[],
  ratePerHour: number,
  baselineMttrMinutes = 90
): {
  repairCount: number;
  currentMttrMinutes: number;
  baselineMttrMinutes: number;
  minutesSavedPerRepair: number;
  totalMinutesSaved: number;
  estimatedSavingsInr: number;
  approvedCoveragePct: number;
} {
  const approved = repairs.filter((r) => r.status === "approved");
  const timed = approved.filter(
    (r) => typeof r.downtime_minutes === "number" && r.downtime_minutes >= 0
  );
  const currentMttrMinutes =
    timed.length > 0
      ? Math.round(
          timed.reduce((s, r) => s + (r.downtime_minutes || 0), 0) / timed.length
        )
      : 0;
  const safeBaseline = Math.max(5, baselineMttrMinutes);
  const minutesSavedPerRepair =
    timed.length > 0 ? Math.max(0, safeBaseline - currentMttrMinutes) : 0;
  const totalMinutesSaved = minutesSavedPerRepair * timed.length;
  const estimatedSavingsInr = Math.round(
    (totalMinutesSaved / 60) * Math.max(0, ratePerHour)
  );
  const approvedCoveragePct =
    repairs.length > 0 ? Math.round((approved.length / repairs.length) * 100) : 0;

  return {
    repairCount: approved.length,
    currentMttrMinutes,
    baselineMttrMinutes: safeBaseline,
    minutesSavedPerRepair,
    totalMinutesSaved,
    estimatedSavingsInr,
    approvedCoveragePct,
  };
}
