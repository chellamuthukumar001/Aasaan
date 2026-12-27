"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  CheckSquare,
  CloudOff,
  FileScan,
  FlaskConical,
  GraduationCap,
  MessageSquareText,
  Mic,
  Package,
  QrCode,
  ShieldAlert,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import { getLangConfig } from "@/lib/languages";
import { listOfflineNotes } from "@/lib/offline-queue";

interface HomeStats {
  pendingCount: number;
  openFaultCount: number;
  repeatFaultCount: number;
  singleExpertMachines: number;
  totalDowntimeCost: number;
  currencySymbol: string;
}

export default function HomePage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const cfg = getLangConfig(lang);
  const [offlineCount, setOfflineCount] = useState(0);
  const [stats, setStats] = useState<HomeStats>({
    pendingCount: 0,
    openFaultCount: 0,
    repeatFaultCount: 0,
    singleExpertMachines: 0,
    totalDowntimeCost: 0,
    currencySymbol: "₹",
  });

  useEffect(() => {
    listOfflineNotes()
      .then((n) => setOfflineCount(n.length))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.all([
      fetch("/api/insights").then((r) => (r.ok ? r.json() : null)),
      user.role !== "worker"
        ? fetch("/api/repairs?status=pending").then((r) =>
            r.ok ? r.json() : { repairs: [] }
          )
        : Promise.resolve({ repairs: [] }),
      user.role !== "worker"
        ? fetch("/api/faults").then((r) => (r.ok ? r.json() : { faults: [] }))
        : Promise.resolve({ faults: [] }),
    ])
      .then(([ins, pend, flt]) => {
        if (cancelled) return;
        setStats({
          pendingCount: (pend?.repairs || []).length,
          openFaultCount: (flt?.faults || []).filter(
            (f: { status: string }) => f.status === "open"
          ).length,
          repeatFaultCount: ins?.summary?.repeatFaultCount || 0,
          singleExpertMachines: ins?.summary?.singleExpertMachines || 0,
          totalDowntimeCost: ins?.summary?.totalDowntimeCost || 0,
          currencySymbol: ins?.summary?.currencySymbol || "₹",
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (loading || !user) {
    return <VideoLoader label="Opening workshop…" />;
  }

  const canRecord = user.role === "technician" || user.role === "owner";

  return (
    <AppShell user={user} lang={lang} onLangChange={setLang}>
      <div className="space-y-4">
        {/* Sleek Workshop Banner */}
        <div className="card-elevated flex items-center justify-between gap-3 rounded-3xl px-4 py-3.5">
          <div className="min-w-0">
            <div className="truncate text-[11px] font-black uppercase tracking-wider text-[#f5820d]">
              {user.workshopName}
            </div>
            <div className="truncate text-lg font-black text-[#141845]">
              {user.name}
            </div>
            <div className="truncate text-xs font-medium text-slate-500">
              {cfg.ui.tagline}
            </div>
          </div>
          <div className="shrink-0 rounded-2xl bg-[#f6f5f1] px-3 py-2 text-right ring-1 ring-[#141845]/8">
            <div className="text-[10px] font-bold uppercase text-slate-500">
              Downtime
            </div>
            <div className="text-sm font-black text-[#141845]">
              {stats.currencySymbol}
              {stats.totalDowntimeCost.toLocaleString("en-IN")}
            </div>
          </div>
        </div>

        {/* Repeat Fault Alert Banner (if any machine hit same issue 3+ times / 30d) */}
        {stats.repeatFaultCount > 0 && (
          <Link
            href="/insights"
            className="flex items-center gap-3 rounded-2xl border-2 border-red-300 bg-red-50 px-4 py-3 text-red-900 shadow-sm transition active:scale-[0.98]"
          >
            <AlertTriangle className="h-5 w-5 shrink-0 text-red-600" />
            <div className="text-xs font-extrabold">
              {stats.repeatFaultCount} repeat fault alert
              {stats.repeatFaultCount > 1 ? "s" : ""} (3+ times in 30 days) — tap
              to review
            </div>
          </Link>
        )}

        {/* Two LARGE Hero Action Buttons (stacked on mobile, side-by-side on desktop) */}
        <div className="grid gap-3.5 sm:grid-cols-2 lg:gap-4">
          <Link
            href={canRecord ? "/record" : "/ask"}
            className={`group relative flex min-h-[126px] flex-col justify-between overflow-hidden rounded-[1.75rem] p-5 text-white shadow-lg transition active:scale-[0.98] ${
              canRecord
                ? "hero-brand shadow-[#141845]/25"
                : "bg-slate-400 opacity-80"
            }`}
          >
            <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[#f5820d]/25 blur-2xl" />
            <div className="relative flex items-center justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f5820d] text-white shadow-md">
                <Mic className="h-6 w-6" />
              </div>
              <span className="rounded-full bg-white/15 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider">
                {canRecord ? "Voice · Offline Ready" : "Tech / Owner"}
              </span>
            </div>
            <div className="relative">
              <div className="text-2xl font-black tracking-tight">
                {cfg.ui.recordFix}
              </div>
              <div className="mt-0.5 text-xs font-medium text-indigo-100/90">
                {cfg.ui.recordSub}
              </div>
            </div>
          </Link>

          <Link
            href="/ask"
            className="hero-accent relative flex min-h-[126px] flex-col justify-between overflow-hidden rounded-[1.75rem] p-5 text-white shadow-lg shadow-emerald-900/20 transition active:scale-[0.98]"
          >
            <div className="pointer-events-none absolute -right-6 -bottom-6 h-28 w-28 rounded-full bg-white/15 blur-2xl" />
            <div className="relative flex items-center justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
                <MessageSquareText className="h-6 w-6" />
              </div>
              <span className="rounded-full bg-white/20 px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider">
                23 Indian Languages
              </span>
            </div>
            <div className="relative">
              <div className="text-2xl font-black tracking-tight">
                {cfg.ui.askAasaan}
              </div>
              <div className="mt-0.5 text-xs font-medium text-emerald-50/90">
                {cfg.ui.askSub}
              </div>
            </div>
          </Link>
        </div>

        {/* Open fault alert strip */}
        {canRecord && stats.openFaultCount > 0 && (
          <Link
            href="/approve?tab=faults"
            className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950 transition active:scale-[0.98]"
          >
            <ShieldAlert className="h-5 w-5 shrink-0 text-[#f5820d]" />
            <div className="text-xs font-extrabold">
              {stats.openFaultCount} open fault
              {stats.openFaultCount > 1 ? "s" : ""} waiting for a technician fix
            </div>
          </Link>
        )}

        {/* Feature Grid (2 cols mobile, 4 cols full-screen desktop) */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <Link
            href="/insights"
            className="card-elevated flex min-h-[92px] flex-col justify-between rounded-2xl p-4 transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <div className="flex items-center justify-between">
              <BarChart3 className="h-6 w-6 text-[#141845]" />
              {stats.singleExpertMachines > 0 && (
                <span className="rounded-full bg-[#f5820d] px-2 py-0.5 text-[10px] font-black text-white">
                  {stats.singleExpertMachines} gap
                </span>
              )}
            </div>
            <div>
              <div className="text-sm font-black text-[#141845]">Insights</div>
              <div className="text-[10px] font-semibold text-slate-500">
                Cost · Repeat · Gaps
              </div>
            </div>
          </Link>

          <Link
            href="/parts"
            className="card-elevated flex min-h-[92px] flex-col justify-between rounded-2xl p-4 transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <Package className="h-6 w-6 text-emerald-700" />
            <div>
              <div className="text-sm font-black text-[#141845]">
                Spare Parts
              </div>
              <div className="text-[10px] font-semibold text-slate-500">
                Used parts & stock
              </div>
            </div>
          </Link>

          <Link
            href="/training"
            className="card-elevated flex min-h-[92px] flex-col justify-between rounded-2xl p-4 transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <GraduationCap className="h-6 w-6 text-[#f5820d]" />
            <div>
              <div className="text-sm font-black text-[#141845]">
                Training Mode
              </div>
              <div className="text-[10px] font-semibold text-slate-500">
                Practice past faults
              </div>
            </div>
          </Link>

          <Link
            href="/machines"
            className="card-elevated flex min-h-[92px] flex-col justify-between rounded-2xl p-4 transition hover:-translate-y-0.5 active:scale-[0.98]"
          >
            <QrCode className="h-6 w-6 text-[#141845]" />
            <div>
              <div className="text-sm font-black text-[#141845]">
                {cfg.ui.machinesQr}
              </div>
              <div className="text-[10px] font-semibold text-slate-500">
                Printable QR stickers
              </div>
            </div>
          </Link>
        </div>

        {/* Utility row: Approval, Logbook Scan, Offline Queue, Beta Lab */}
        <div className="grid grid-cols-4 gap-2">
          <Link
            href="/approve"
            className="card-elevated flex flex-col items-center justify-center gap-1 rounded-2xl px-1.5 py-3 text-center transition active:scale-[0.98]"
          >
            <div className="relative">
              <CheckSquare className="h-5 w-5 text-emerald-700" />
              {stats.pendingCount > 0 && (
                <span className="absolute -right-2.5 -top-1.5 rounded-full bg-orange-500 px-1.5 text-[9px] font-black text-white">
                  {stats.pendingCount}
                </span>
              )}
            </div>
            <span className="text-[10px] font-extrabold text-[#141845]">
              Approve
            </span>
          </Link>

          <Link
            href="/logbook"
            className="card-elevated flex flex-col items-center justify-center gap-1 rounded-2xl px-1.5 py-3 text-center transition active:scale-[0.98]"
          >
            <FileScan className="h-5 w-5 text-[#141845]" />
            <span className="text-[10px] font-extrabold text-[#141845]">
              Logbook
            </span>
          </Link>

          <Link
            href="/offline"
            className="card-elevated flex flex-col items-center justify-center gap-1 rounded-2xl px-1.5 py-3 text-center transition active:scale-[0.98]"
          >
            <div className="relative">
              <CloudOff className="h-5 w-5 text-[#f5820d]" />
              {offlineCount > 0 && (
                <span className="absolute -right-2.5 -top-1.5 rounded-full bg-[#141845] px-1.5 text-[9px] font-black text-white">
                  {offlineCount}
                </span>
              )}
            </div>
            <span className="text-[10px] font-extrabold text-[#141845]">
              Offline
            </span>
          </Link>

          <Link
            href="/beta"
            className="card-elevated flex flex-col items-center justify-center gap-1 rounded-2xl px-1.5 py-3 text-center transition active:scale-[0.98]"
          >
            <FlaskConical className="h-5 w-5 text-indigo-700" />
            <span className="text-[10px] font-extrabold text-[#141845]">
              Beta Lab
            </span>
          </Link>
        </div>

        <p className="pt-1 text-center text-[11px] font-bold text-orange-800">
          ⚠ {cfg.ui.isolatePower}
        </p>
      </div>
    </AppShell>
  );
}
