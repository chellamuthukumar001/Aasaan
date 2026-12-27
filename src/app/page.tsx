"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BarChart3,
  CheckSquare,
  ChevronDown,
  CloudOff,
  FileScan,
  FlaskConical,
  GraduationCap,
  LayoutGrid,
  MessageSquareText,
  Mic,
  Package,
  QrCode,
  ShieldAlert,
  UserCheck,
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
}

export default function HomePage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const cfg = getLangConfig(lang);
  const [offlineCount, setOfflineCount] = useState(0);
  const [manageExpanded, setManageExpanded] = useState(false);
  const [stats, setStats] = useState<HomeStats>({
    pendingCount: 0,
    openFaultCount: 0,
    repeatFaultCount: 0,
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
      user.role !== "worker"
        ? fetch("/api/insights").then((r) => (r.ok ? r.json() : null))
        : Promise.resolve(null),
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

  const manageLinks = [
    {
      href: "/approve",
      label: "Approvals & Danger",
      icon: CheckSquare,
      badge: stats.pendingCount > 0 ? stats.pendingCount : undefined,
    },
    { href: "/changes", label: "Changes & Review", icon: AlertTriangle },
    { href: "/retire", label: "Retirement Mode", icon: UserCheck },
    { href: "/machines", label: "Machines & QR", icon: QrCode },
    { href: "/insights", label: "Insights", icon: BarChart3 },
    { href: "/parts", label: "Spare Parts", icon: Package },
    { href: "/logbook", label: "Scan Logbook", icon: FileScan },
    { href: "/training", label: "Training Mode", icon: GraduationCap },
    {
      href: "/offline",
      label: "Offline Queue",
      icon: CloudOff,
      badge: offlineCount > 0 ? offlineCount : undefined,
    },
    ...(user.isBetaTester
      ? [{ href: "/beta", label: "Beta Lab", icon: FlaskConical }]
      : []),
  ];

  return (
    <AppShell user={user} lang={lang} onLangChange={setLang}>
      <div className="space-y-4">
        {/* Clean Workshop Header */}
        <section className="rounded-2xl border border-[#E2E5EF] bg-white p-4">
          <div className="text-xs font-bold uppercase tracking-wide text-[#F28C28]">
            {user.workshopName}
          </div>
          <h1 className="mt-0.5 text-xl font-extrabold leading-snug text-[#1B1C4B]">
            {user.name}
          </h1>
          <p className="mt-0.5 text-sm text-[#4B526D]">{cfg.ui.tagline}</p>
        </section>

        {/* Actionable alert pills */}
        {canRecord && stats.repeatFaultCount > 0 && (
          <Link
            href="/insights"
            className="flex min-h-[48px] items-center gap-3 rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-bold text-red-900"
          >
            <AlertTriangle className="h-5 w-5 shrink-0 text-red-700" />
            <span>
              {stats.repeatFaultCount} repeat fault alert
              {stats.repeatFaultCount > 1 ? "s" : ""} (3+ times in 30 days)
            </span>
          </Link>
        )}

        {canRecord && stats.openFaultCount > 0 && (
          <Link
            href="/approve?tab=faults"
            className="flex min-h-[48px] items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-950"
          >
            <ShieldAlert className="h-5 w-5 shrink-0 text-[#F28C28]" />
            <span>
              {stats.openFaultCount} open fault
              {stats.openFaultCount > 1 ? "s" : ""} waiting for a fix
            </span>
          </Link>
        )}

        {/* Two Large Primary Actions (role-aware) */}
        <section
          aria-label="Primary actions"
          className={`grid gap-3.5 ${canRecord ? "sm:grid-cols-2" : "grid-cols-1"}`}
        >
          <Link
            href="/ask"
            className="flex min-h-[144px] flex-col justify-between rounded-2xl border-2 border-[#F28C28] bg-[#F28C28] p-5 text-[#1B1C4B]"
          >
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#1B1C4B] text-white">
              <MessageSquareText className="h-6 w-6" />
            </div>
            <div>
              <div className="text-2xl font-extrabold leading-snug">
                Machine problem
              </div>
              <div className="mt-1 text-sm font-semibold leading-snug text-[#1B1C4B]/85">
                {cfg.ui.askSub}
              </div>
            </div>
          </Link>

          {canRecord ? (
            <Link
              href="/record"
              className="flex min-h-[144px] flex-col justify-between rounded-2xl border-2 border-[#1B1C4B] bg-[#1B1C4B] p-5 text-white"
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F28C28] text-[#1B1C4B]">
                <Mic className="h-6 w-6" />
              </div>
              <div>
                <div className="text-2xl font-extrabold leading-snug">
                  Record a repair
                </div>
                <div className="mt-1 text-sm font-medium leading-snug text-indigo-100">
                  {cfg.ui.recordSub}
                </div>
              </div>
            </Link>
          ) : (
            <div className="rounded-2xl border border-[#E2E5EF] bg-white p-4 text-sm text-[#4B526D]">
              <div className="flex items-center gap-2 font-bold text-[#1B1C4B]">
                <Mic className="h-4 w-4 text-[#F28C28]" />
                Need to save a new fix?
              </div>
              <p className="mt-1 leading-relaxed">
                Ask your technician or owner to record repairs. You can search
                approved fixes and hear them in your language anytime.
              </p>
            </div>
          )}
        </section>

        {/* Single consolidated "Manage" menu for owners & technicians */}
        {canRecord && (
          <section className="overflow-hidden rounded-2xl border border-[#E2E5EF] bg-white">
            <button
              type="button"
              onClick={() => setManageExpanded((prev) => !prev)}
              aria-expanded={manageExpanded}
              className="flex min-h-[56px] w-full items-center justify-between px-4 text-left"
            >
              <span className="flex items-center gap-3 text-base font-extrabold text-[#1B1C4B]">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF4E8] text-[#F28C28]">
                  <LayoutGrid className="h-5 w-5" />
                </span>
                Manage
                {stats.pendingCount > 0 && (
                  <span className="rounded-full bg-[#F28C28] px-2.5 py-0.5 text-xs font-extrabold text-[#1B1C4B]">
                    {stats.pendingCount} pending
                  </span>
                )}
              </span>
              <ChevronDown
                className={`h-5 w-5 text-[#4B526D] transition-transform ${
                  manageExpanded ? "rotate-180" : ""
                }`}
              />
            </button>

            {manageExpanded && (
              <div className="grid grid-cols-1 gap-2 border-t border-[#E2E5EF] p-3 sm:grid-cols-2">
                {manageLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="flex min-h-[52px] items-center justify-between rounded-xl border border-[#E2E5EF] bg-[#F8F8FB] px-3.5 text-sm font-bold text-[#1B1C4B]"
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="h-5 w-5 shrink-0 text-[#1B1C4B]" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span className="rounded-full bg-[#F28C28] px-2 py-0.5 text-xs font-extrabold text-[#1B1C4B]">
                          {item.badge}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Clear Safety Footer */}
        <p className="rounded-xl border border-orange-300 bg-[#FFF7ED] px-4 py-3 text-center text-sm font-bold text-[#9A3412]">
          ⚠ {cfg.ui.isolatePower}
        </p>
      </div>
    </AppShell>
  );
}
