export type PlanTier = "starter" | "growth" | "oem";

export interface PlanDefinition {
  tier: PlanTier;
  name: string;
  priceInrMonthly: number;
  maxMachines: number;
  monthlyApiQuota: number;
  highlights: string[];
}

export const PLAN_CATALOG: Record<PlanTier, PlanDefinition> = {
  starter: {
    tier: "starter",
    name: "Starter",
    priceInrMonthly: 2999,
    maxMachines: 15,
    monthlyApiQuota: 2000,
    highlights: [
      "Up to 15 machines & unlimited workers",
      "23 Indian languages + QR stickers",
      "Offline recording queue & repair photos",
    ],
  },
  growth: {
    tier: "growth",
    name: "Growth",
    priceInrMonthly: 7999,
    maxMachines: 60,
    monthlyApiQuota: 10000,
    highlights: [
      "Up to 60 machines & ISO PDF exports",
      "WhatsApp Bot & Monday Owner Digest",
      "Danger Stop certs, PM reminders & ROI analytics",
    ],
  },
  oem: {
    tier: "oem",
    name: "OEM / Multi-Plant",
    priceInrMonthly: 19999,
    maxMachines: 500,
    monthlyApiQuota: 50000,
    highlights: [
      "White-label branding & custom colors/logo",
      "Multi-plant fleet sync & starter packs",
      "ERP/Tally/Zoho webhooks & SLA tickets",
    ],
  },
};

export function currentMonthKey(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
