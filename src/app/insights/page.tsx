"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  GraduationCap,
  IndianRupee,
  Loader2,
  Repeat,
  Save,
  ShieldAlert,
  UserCheck,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import type {
  DowntimeCostItem,
  ExpertGapItem,
  RepeatFaultAlert,
  WorkshopSettings,
} from "@/lib/types";

interface InsightsPayload {
  settings: WorkshopSettings;
  summary: {
    repeatFaultCount: number;
    singleExpertMachines: number;
    totalDowntimeMinutes: number;
    totalDowntimeCost: number;
    currencySymbol: string;
  };
  repeatFaults: RepeatFaultAlert[];
  expertGaps: ExpertGapItem[];
  downtimeCosts: DowntimeCostItem[];
  roi?: {
    repairCount: number;
    currentMttrMinutes: number;
    baselineMttrMinutes: number;
    minutesSavedPerRepair: number;
    totalMinutesSaved: number;
    estimatedSavingsInr: number;
    approvedCoveragePct: number;
  };
}

export default function InsightsPage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const [data, setData] = useState<InsightsPayload | null>(null);
  const [rateInput, setRateInput] = useState("1500");
  const [savingRate, setSavingRate] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetch("/api/insights")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: InsightsPayload | null) => {
        if (!cancelled && d) {
          setData(d);
          setRateInput(String(d.settings.downtime_rate_per_hour));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleSaveRate = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(rateInput);
    if (!Number.isFinite(numeric) || numeric < 0) return;
    setSavingRate(true);
    setNotice(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          downtime_rate_per_hour: numeric,
          currency_symbol: data?.settings.currency_symbol || "₹",
        }),
      });
      if (res.ok) {
        const refreshed = await fetch("/api/insights").then((r) => r.json());
        setData(refreshed);
        setNotice("Hourly downtime rate updated — costs recalculated.");
      } else {
        const err = await res.json().catch(() => ({}));
        setNotice(err.error || "Only the owner can update the hourly rate.");
      }
    } finally {
      setSavingRate(false);
    }
  };

  if (loading || !user) {
    return <VideoLoader label="Loading workshop insights…" />;
  }

  const sym = data?.summary.currencySymbol || "₹";
  const maxCost = Math.max(
    1,
    ...(data?.downtimeCosts.map((c) => c.estimated_cost) || [1])
  );

  return (
    <AppShell
      user={user}
      lang={lang}
      onLangChange={setLang}
      title="Workshop Insights"
      backHref="/"
    >
      {!data ? (
        <VideoLoader label="Calculating downtime & risk…" />
      ) : (
        <div className="space-y-4">
          {/* KPI Hero Strip */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="card-elevated rounded-2xl p-3 text-center">
              <div
                className={`text-2xl font-black ${
                  data.summary.repeatFaultCount > 0
                    ? "text-red-600"
                    : "text-emerald-700"
                }`}
              >
                {data.summary.repeatFaultCount}
              </div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Repeat Alerts
              </div>
            </div>
            <div className="card-elevated rounded-2xl p-3 text-center">
              <div
                className={`text-2xl font-black ${
                  data.summary.singleExpertMachines > 0
                    ? "text-[#f5820d]"
                    : "text-emerald-700"
                }`}
              >
                {data.summary.singleExpertMachines}
              </div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                1-Expert Risk
              </div>
            </div>
            <div className="card-elevated rounded-2xl p-3 text-center">
              <div className="text-xl font-black text-[#141845]">
                {sym}
                {data.summary.totalDowntimeCost.toLocaleString("en-IN")}
              </div>
              <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                Downtime Loss
              </div>
            </div>
          </div>

          {notice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900">
              {notice}
            </div>
          )}

          {/* #7 ROI & MTTR Summary Card */}
          {data.roi && (
            <div className="card-elevated rounded-2xl p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wide text-[#141845]">
                  ROI &amp; MTTR Impact
                </span>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                  {data.roi.approvedCoveragePct}% Approved Coverage
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <div className="text-lg font-black text-[#141845]">
                    {data.roi.currentMttrMinutes}m
                  </div>
                  <div className="text-[10px] font-bold text-slate-500">
                    Current MTTR
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <div className="text-lg font-black text-slate-500">
                    {data.roi.baselineMttrMinutes}m
                  </div>
                  <div className="text-[10px] font-bold text-slate-500">
                    Baseline MTTR
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-50 p-2.5">
                  <div className="text-lg font-black text-emerald-700">
                    {sym}
                    {data.roi.estimatedSavingsInr.toLocaleString("en-IN")}
                  </div>
                  <div className="text-[10px] font-bold text-emerald-800">
                    Est. Saved
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 1. REPEAT FAULT WARNINGS (>= 3x in 30 days) */}
          <section className="card-elevated space-y-3 rounded-3xl p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600">
                  <Repeat className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-[#141845]">
                    Repeat Fault Warnings
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Same problem 3+ times in the last 30 days
                  </p>
                </div>
              </div>
            </div>

            {data.repeatFaults.length === 0 ? (
              <div className="flex items-center gap-2 rounded-2xl bg-emerald-50/70 px-3.5 py-3 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                No repeat fault spikes detected in the past 30 days.
              </div>
            ) : (
              <div className="space-y-2.5">
                {data.repeatFaults.map((alert) => (
                  <div
                    key={`${alert.machine_id}-${alert.fault_label}`}
                    className="rounded-2xl border-2 border-red-300 bg-red-50 p-3.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="inline-flex items-center gap-1 text-xs font-black text-red-800">
                          <AlertTriangle className="h-4 w-4" />
                          {alert.machine_name} ({alert.qr_id})
                        </div>
                        <p className="mt-1 text-sm font-bold text-slate-900">
                          {alert.fault_label}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-red-600 px-2.5 py-1 text-xs font-black text-white">
                        {alert.occurrences_30d}× / 30d
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {alert.record_codes.map((code) => (
                        <span
                          key={code}
                          className="rounded bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-red-800 ring-1 ring-red-200"
                        >
                          {code}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 2. DOWNTIME COST ESTIMATOR */}
          <section className="card-elevated space-y-3 rounded-3xl p-4">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-[#f5820d]">
                <IndianRupee className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-black text-[#141845]">
                  Downtime Cost per Machine
                </h2>
                <p className="text-[11px] text-slate-500">
                  {data.summary.totalDowntimeMinutes} min logged × {sym}
                  {Number(data.settings.downtime_rate_per_hour).toLocaleString(
                    "en-IN"
                  )}
                  /hr
                </p>
              </div>
            </div>

            {user.role === "owner" && (
              <form
                onSubmit={handleSaveRate}
                className="flex items-center gap-2 rounded-2xl bg-[#f6f5f1] p-2.5"
              >
                <label className="text-[11px] font-bold text-slate-600">
                  Hourly Rate ({sym}/hr):
                </label>
                <input
                  type="number"
                  min={0}
                  step="50"
                  value={rateInput}
                  onChange={(e) => setRateInput(e.target.value)}
                  className="w-28 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-extrabold text-[#141845]"
                />
                <button
                  type="submit"
                  disabled={savingRate}
                  className="ml-auto inline-flex items-center gap-1 rounded-xl bg-[#141845] px-3 py-1.5 text-xs font-extrabold text-white disabled:opacity-60"
                >
                  {savingRate ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5 text-[#f5820d]" />
                  )}
                  Save
                </button>
              </form>
            )}

            <div className="space-y-2.5">
              {data.downtimeCosts.map((item) => {
                const pct =
                  item.estimated_cost > 0
                    ? Math.max(6, Math.round((item.estimated_cost / maxCost) * 100))
                    : 0;
                return (
                  <div key={item.machine_id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800">
                        {item.machine_name}{" "}
                        <span className="text-[11px] font-medium text-slate-400">
                          ({item.total_minutes}m)
                        </span>
                      </span>
                      <span className="font-black text-[#141845]">
                        {sym}
                        {item.estimated_cost.toLocaleString("en-IN")}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#141845] to-[#f5820d] transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 3. EXPERT GAP REPORT (Single-point-of-failure technician risk) */}
          <section className="card-elevated space-y-3 rounded-3xl p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-[#141845]">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-[#141845]">
                    Expert Gap Report
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Machines where only 1 person knows the repair
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              {data.expertGaps.map((g) => (
                <div
                  key={g.machine_id}
                  className={`rounded-2xl border p-3.5 ${
                    g.risk_level === "critical"
                      ? "border-amber-300 bg-amber-50/70"
                      : g.risk_level === "healthy"
                        ? "border-emerald-200 bg-emerald-50/50"
                        : "border-slate-200 bg-slate-50"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-extrabold text-slate-900">
                        {g.machine_name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {g.qr_id} · {g.repair_count} fix
                        {g.repair_count === 1 ? "" : "es"} recorded
                      </div>
                    </div>
                    {g.risk_level === "critical" ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-600 px-2.5 py-0.5 text-[10px] font-black text-white">
                        <ShieldAlert className="h-3 w-3" />
                        1 Expert Only
                      </span>
                    ) : g.risk_level === "healthy" ? (
                      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-700 px-2.5 py-0.5 text-[10px] font-black text-white">
                        <UserCheck className="h-3 w-3" />
                        {g.unique_technicians} Experts
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-slate-200 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                        No Fixes Yet
                      </span>
                    )}
                  </div>

                  {g.technicians.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {g.technicians.map((t) => (
                        <span
                          key={t.name}
                          className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-bold text-slate-700 ring-1 ring-slate-200"
                        >
                          {t.name} ({t.count})
                        </span>
                      ))}
                    </div>
                  )}

                  {g.risk_level === "critical" && (
                    <Link
                      href="/training"
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-[#141845] px-3 py-1.5 text-[11px] font-extrabold text-white"
                    >
                      <GraduationCap className="h-3.5 w-3.5 text-[#f5820d]" />
                      Cross-train team with Training Mode
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </section>

          <Link
            href="/approve"
            className="flex min-h-[48px] w-full items-center justify-center rounded-2xl border border-[#141845]/15 bg-white text-sm font-extrabold text-[#141845] shadow-sm hover:bg-slate-50"
          >
            Open Owner Approval Queue & Open Faults
          </Link>
        </div>
      )}
    </AppShell>
  );
}
