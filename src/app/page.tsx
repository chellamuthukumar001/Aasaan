"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckSquare,
  FlaskConical,
  MessageSquareText,
  Mic,
  QrCode,
  ShieldAlert,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useSessionLang } from "@/components/useSessionLang";
import { getLangConfig } from "@/lib/languages";

export default function HomePage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const cfg = getLangConfig(lang);
  const [pendingCount, setPendingCount] = useState(0);
  const [openFaultCount, setOpenFaultCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    if (user.role === "owner" || user.role === "technician") {
      fetch("/api/repairs?status=pending")
        .then((r) => (r.ok ? r.json() : { repairs: [] }))
        .then((d) => setPendingCount((d.repairs || []).length))
        .catch(() => {});
      fetch("/api/faults")
        .then((r) => (r.ok ? r.json() : { faults: [] }))
        .then((d) =>
          setOpenFaultCount(
            (d.faults || []).filter((f: { status: string }) => f.status === "open")
              .length
          )
        )
        .catch(() => {});
    }
  }, [user]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f6f2]">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-300 border-t-[#1e3a5f]" />
      </div>
    );
  }

  const canRecord = user.role === "technician" || user.role === "owner";

  return (
    <AppShell user={user} lang={lang} onLangChange={setLang}>
      <div className="space-y-5">
        {/* Workshop greeting */}
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {user.workshopName}
          </div>
          <div className="mt-0.5 text-lg font-extrabold text-slate-900">
            {user.name}
          </div>
          <div className="mt-1 text-xs font-medium text-slate-500">
            {cfg.ui.tagline}
          </div>
        </div>

        {/* Two LARGE primary buttons */}
        <div className="grid gap-4">
          <Link
            href={canRecord ? "/record" : "/ask"}
            className={`group flex min-h-[132px] flex-col justify-between rounded-3xl p-6 text-white shadow-md transition active:scale-[0.98] ${
              canRecord
                ? "bg-[#1e3a5f] hover:bg-[#152b47]"
                : "bg-slate-400 opacity-75"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
                <Mic className="h-7 w-7" />
              </div>
              <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
                {canRecord ? "Voice · 30s" : "Tech / Owner"}
              </span>
            </div>
            <div>
              <div className="text-2xl font-black tracking-tight">
                {cfg.ui.recordFix}
              </div>
              <div className="mt-0.5 text-sm font-medium text-blue-100">
                {cfg.ui.recordSub}
              </div>
            </div>
          </Link>

          <Link
            href="/ask"
            className="flex min-h-[132px] flex-col justify-between rounded-3xl bg-emerald-700 p-6 text-white shadow-md transition hover:bg-emerald-800 active:scale-[0.98]"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15">
                <MessageSquareText className="h-7 w-7" />
              </div>
              <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
                TA · HI · EN
              </span>
            </div>
            <div>
              <div className="text-2xl font-black tracking-tight">
                {cfg.ui.askAasaan}
              </div>
              <div className="mt-0.5 text-sm font-medium text-emerald-100">
                {cfg.ui.askSub}
              </div>
            </div>
          </Link>
        </div>

        {/* Open fault alert strip for technicians/owners */}
        {canRecord && openFaultCount > 0 && (
          <Link
            href="/approve?tab=faults"
            className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950"
          >
            <ShieldAlert className="h-5 w-5 shrink-0 text-amber-600" />
            <div className="text-sm font-bold">
              {openFaultCount} open fault{openFaultCount > 1 ? "s" : ""} waiting
              for a technician fix
            </div>
          </Link>
        )}

        {/* Secondary navigation */}
        <div className="grid grid-cols-2 gap-3">
          <Link
            href="/machines"
            className="flex min-h-[82px] flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 active:scale-[0.98]"
          >
            <QrCode className="h-6 w-6 text-[#1e3a5f]" />
            <span className="text-sm font-extrabold text-slate-900">
              {cfg.ui.machinesQr}
            </span>
          </Link>

          <Link
            href="/approve"
            className="flex min-h-[82px] flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-slate-300 active:scale-[0.98]"
          >
            <div className="flex items-center justify-between">
              <CheckSquare className="h-6 w-6 text-emerald-700" />
              {pendingCount > 0 && (
                <span className="rounded-full bg-orange-500 px-2 py-0.5 text-xs font-black text-white">
                  {pendingCount}
                </span>
              )}
            </div>
            <span className="text-sm font-extrabold text-slate-900">
              {cfg.ui.ownerApproval}
            </span>
          </Link>
        </div>

        {canRecord && (
          <Link
            href="/beta"
            className="flex items-center justify-between rounded-2xl border border-indigo-200 bg-indigo-50/70 px-4 py-3 text-indigo-950 transition hover:bg-indigo-100/70"
          >
            <div className="flex items-center gap-2.5">
              <FlaskConical className="h-5 w-5 text-indigo-700" />
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wide">
                  Sarvam Beta Lab
                </div>
                <div className="text-[11px] font-medium text-indigo-800/80">
                  Telemetry, Saaras v4 A/B probe & report export
                </div>
              </div>
            </div>
            <span className="rounded-lg bg-indigo-700 px-2 py-1 text-[10px] font-extrabold text-white">
              BETA
            </span>
          </Link>
        )}

        <p className="pt-2 text-center text-[11px] font-semibold text-orange-800">
          ⚠ {cfg.ui.isolatePower}
        </p>
      </div>
    </AppShell>
  );
}
