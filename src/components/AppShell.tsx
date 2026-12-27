"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckSquare,
  ChevronDown,
  CloudOff,
  FileScan,
  FlaskConical,
  Globe,
  GraduationCap,
  Home,
  LayoutGrid,
  LogOut,
  MessageSquareText,
  Mic,
  Package,
  QrCode,
  UserCheck,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import {
  getLangConfig,
  LANGUAGE_LIST,
  QUICK_HEADER_LANGUAGES,
  type LangCode,
} from "@/lib/languages";
import { listOfflineNotes } from "@/lib/offline-queue";
import type { SessionUser } from "@/lib/types";

interface AppShellProps {
  user: SessionUser | null;
  lang: LangCode;
  onLangChange: (lang: LangCode) => void;
  title?: string;
  backHref?: string;
  children: React.ReactNode;
}

const subscribeNet = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};
const getNetSnapshot = () => navigator.onLine;
const getServerNetSnapshot = () => true;

export function AppShell({
  user,
  lang,
  onLangChange,
  title,
  backHref,
  children,
}: AppShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const cfg = getLangConfig(lang);

  const online = useSyncExternalStore(
    subscribeNet,
    getNetSnapshot,
    getServerNetSnapshot
  );
  const [offlineCount, setOfflineCount] = useState(0);
  const [manageOpen, setManageOpen] = useState(false);

  useEffect(() => {
    const syncQueue = () => {
      listOfflineNotes()
        .then((notes) => setOfflineCount(notes.length))
        .catch(() => {});
    };

    syncQueue();
    window.addEventListener("aasaan-offline-queue-changed", syncQueue);
    return () => {
      window.removeEventListener("aasaan-offline-queue-changed", syncQueue);
    };
  }, []);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const setAndSaveLang = (next: LangCode) => {
    onLangChange(next);
    try {
      localStorage.setItem("aasaan_lang", next);
    } catch {
      // ignore
    }
  };

  const isManager = user?.role === "owner" || user?.role === "technician";
  const isBetaTester = Boolean(user?.isBetaTester);

  const manageItems = [
    { href: "/approve", label: "Approvals & Danger", icon: CheckSquare },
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
    ...(isBetaTester
      ? [{ href: "/beta", label: "Beta Lab", icon: FlaskConical }]
      : []),
  ];

  const isManageRoute = manageItems.some((item) =>
    pathname.startsWith(item.href)
  );

  return (
    <div className="flex min-h-screen w-full bg-[#F8F8FB] text-[#11132B]">
      {/* Desktop Sidebar (lg+) */}
      {user && (
        <aside className="no-print sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between border-r border-[#E2E5EF] bg-white p-4 lg:flex">
          <div className="space-y-5 overflow-y-auto pr-1">
            <Link
              href="/"
              className="flex items-center gap-3 rounded-xl p-1.5 hover:bg-[#F8F8FB]"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E2E5EF] bg-white p-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo.png"
                  alt="Aasaan logo"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="truncate text-base font-extrabold leading-snug text-[#1B1C4B]">
                  {cfg.ui.appName} · Aasaan
                </div>
                <div className="truncate text-xs font-semibold text-[#F28C28]">
                  {user.workshopCode} · {user.role}
                </div>
              </div>
            </Link>

            <nav className="space-y-1" aria-label="Main navigation">
              <Link
                href="/"
                className={`flex min-h-[48px] items-center gap-3 rounded-xl px-3 text-sm font-bold ${
                  pathname === "/"
                    ? "bg-[#1B1C4B] text-white"
                    : "text-[#4B526D] hover:bg-[#F1F2F7] hover:text-[#1B1C4B]"
                }`}
              >
                <Home className="h-5 w-5 shrink-0" />
                <span>Home</span>
              </Link>
              <Link
                href="/ask"
                className={`flex min-h-[48px] items-center gap-3 rounded-xl px-3 text-sm font-bold ${
                  pathname.startsWith("/ask")
                    ? "bg-[#1B1C4B] text-white"
                    : "text-[#4B526D] hover:bg-[#F1F2F7] hover:text-[#1B1C4B]"
                }`}
              >
                <MessageSquareText className="h-5 w-5 shrink-0" />
                <span>Machine problem</span>
              </Link>
              {isManager && (
                <Link
                  href="/record"
                  className={`flex min-h-[48px] items-center gap-3 rounded-xl px-3 text-sm font-bold ${
                    pathname.startsWith("/record")
                      ? "bg-[#1B1C4B] text-white"
                      : "text-[#4B526D] hover:bg-[#F1F2F7] hover:text-[#1B1C4B]"
                  }`}
                >
                  <Mic className="h-5 w-5 shrink-0" />
                  <span>Record a repair</span>
                </Link>
              )}
              {!isManager && (
                <Link
                  href="/training"
                  className={`flex min-h-[48px] items-center gap-3 rounded-xl px-3 text-sm font-bold ${
                    pathname.startsWith("/training")
                      ? "bg-[#1B1C4B] text-white"
                      : "text-[#4B526D] hover:bg-[#F1F2F7] hover:text-[#1B1C4B]"
                  }`}
                >
                  <GraduationCap className="h-5 w-5 shrink-0" />
                  <span>Training</span>
                </Link>
              )}
            </nav>

            {isManager && (
              <div className="space-y-1 border-t border-[#E2E5EF] pt-3">
                <button
                  type="button"
                  onClick={() => setManageOpen((o) => !o)}
                  className={`flex min-h-[48px] w-full items-center justify-between rounded-xl px-3 text-sm font-extrabold ${
                    isManageRoute
                      ? "bg-[#FFF4E8] text-[#1B1C4B]"
                      : "text-[#1B1C4B] hover:bg-[#F1F2F7]"
                  }`}
                  aria-expanded={manageOpen || isManageRoute}
                >
                  <span className="flex items-center gap-3">
                    <LayoutGrid className="h-5 w-5 text-[#F28C28]" />
                    Manage
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform ${
                      manageOpen || isManageRoute ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {(manageOpen || isManageRoute) && (
                  <nav
                    className="space-y-0.5 pl-2"
                    aria-label="Manage workshop tools"
                  >
                    {manageItems.map((item) => {
                      const Icon = item.icon;
                      const active = pathname.startsWith(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={`flex min-h-[44px] items-center justify-between gap-2 rounded-xl px-3 text-sm font-semibold ${
                            active
                              ? "bg-[#1B1C4B] text-white"
                              : "text-[#4B526D] hover:bg-[#F1F2F7] hover:text-[#1B1C4B]"
                          }`}
                        >
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.badge !== undefined && (
                            <span className="rounded-full bg-[#F28C28] px-2 py-0.5 text-xs font-extrabold text-[#1B1C4B]">
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </nav>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2 border-t border-[#E2E5EF] pt-3">
            <div className="rounded-xl bg-[#F8F8FB] px-3 py-2">
              <div className="truncate text-sm font-bold text-[#1B1C4B]">
                {user.name}
              </div>
              <div className="truncate text-xs font-medium capitalize text-[#4B526D]">
                {user.workshopName}
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#E2E5EF] bg-white px-3 text-sm font-bold text-[#4B526D] hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </aside>
      )}

      {/* Main Content Area */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        {/* Plain Sticky Header */}
        <header className="no-print sticky top-0 z-40 border-b border-[#E2E5EF] bg-white px-3 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] lg:px-8">
          <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              {backHref ? (
                <Link
                  href={backHref}
                  aria-label="Back"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#E2E5EF] bg-white text-[#1B1C4B]"
                >
                  <ArrowLeft className="h-5 w-5" />
                </Link>
              ) : (
                <Link
                  href="/"
                  className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E2E5EF] bg-white p-1 lg:hidden"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/logo.png"
                    alt="Aasaan logo"
                    className="h-full w-full object-contain"
                  />
                </Link>
              )}
              <div className="min-w-0">
                <div className="truncate text-base font-extrabold leading-snug text-[#1B1C4B]">
                  {title || `${cfg.ui.appName} · Aasaan`}
                </div>
                {user && (
                  <div className="truncate text-xs font-medium text-[#4B526D]">
                    {user.workshopCode} ·{" "}
                    <span className="capitalize">{user.role}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <div className="hidden sm:block">
                <OnlineStatusDot online={online} />
              </div>

              {(!online || offlineCount > 0) && (
                <Link
                  href="/offline"
                  className={`inline-flex min-h-[40px] items-center gap-1 rounded-xl px-2.5 text-xs font-bold ${
                    !online
                      ? "bg-red-100 text-red-800"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {!online ? (
                    <WifiOff className="h-4 w-4" />
                  ) : (
                    <CloudOff className="h-4 w-4" />
                  )}
                  {offlineCount > 0 ? offlineCount : "Off"}
                </Link>
              )}

              {/* Compact language selector */}
              <div className="flex items-center rounded-xl border border-[#E2E5EF] bg-[#F8F8FB] p-0.5">
                {QUICK_HEADER_LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setAndSaveLang(l.code)}
                    className={`hidden min-h-[38px] rounded-lg px-2 text-xs font-bold sm:inline-flex sm:items-center ${
                      lang === l.code
                        ? "bg-[#1B1C4B] text-white"
                        : "text-[#4B526D]"
                    }`}
                  >
                    {l.shortLabel}
                  </button>
                ))}
                <div className="relative flex items-center">
                  <Globe className="pointer-events-none absolute left-2 h-4 w-4 text-[#1B1C4B]" />
                  <select
                    aria-label="Language"
                    value={lang}
                    onChange={(e) => setAndSaveLang(e.target.value as LangCode)}
                    className="min-h-[40px] max-w-[76px] cursor-pointer rounded-lg bg-transparent pl-7 pr-1 text-xs font-bold text-[#1B1C4B] outline-none"
                  >
                    {LANGUAGE_LIST.map((l) => (
                      <option
                        key={l.code}
                        value={l.code}
                        className="bg-white text-slate-900"
                      >
                        {l.shortLabel} · {l.label} ({l.nativeLabel})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {user && (
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E2E5EF] bg-white text-[#4B526D] lg:hidden"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {!online && (
            <div className="mx-auto mt-2 flex w-full max-w-4xl items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-950">
              <span className="inline-flex items-center gap-1.5">
                <WifiOff className="h-4 w-4 shrink-0 text-amber-800" />
                Offline — voice notes stay saved on this phone
              </span>
              <Link href="/offline" className="shrink-0 underline">
                Queue ({offlineCount})
              </Link>
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-28 pt-4 lg:px-8 lg:pb-10 lg:pt-6">
          {children}
        </main>
      </div>

      {/* Mobile "Manage" bottom sheet */}
      {user && isManager && manageOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/40 lg:hidden"
          onClick={() => setManageOpen(false)}
        >
          <div
            className="w-full rounded-t-2xl border-t border-[#E2E5EF] bg-white p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#1B1C4B]">
                Manage workshop
              </h2>
              <button
                type="button"
                aria-label="Close Manage menu"
                onClick={() => setManageOpen(false)}
                className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#E2E5EF] text-[#1B1C4B]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {manageItems.map((item) => {
                const Icon = item.icon;
                const active = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setManageOpen(false)}
                    className={`flex min-h-[52px] items-center gap-2.5 rounded-xl border px-3 text-sm font-bold leading-snug ${
                      active
                        ? "border-[#1B1C4B] bg-[#1B1C4B] text-white"
                        : "border-[#E2E5EF] bg-[#F8F8FB] text-[#1B1C4B]"
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 shrink-0 ${
                        active ? "text-[#F28C28]" : "text-[#1B1C4B]"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation (<lg) */}
      {user && (
        <nav
          aria-label="Primary navigation"
          className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-[#E2E5EF] bg-white px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 lg:hidden"
        >
          <div className="mx-auto grid max-w-lg grid-cols-4 gap-1">
            <Link
              href="/"
              className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-bold ${
                pathname === "/"
                  ? "bg-[#1B1C4B] text-white"
                  : "text-[#4B526D]"
              }`}
            >
              <Home className="h-5 w-5" />
              <span>Home</span>
            </Link>

            <Link
              href="/ask"
              className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-bold ${
                pathname.startsWith("/ask")
                  ? "bg-[#1B1C4B] text-white"
                  : "text-[#4B526D]"
              }`}
            >
              <MessageSquareText className="h-5 w-5" />
              <span>Problem</span>
            </Link>

            {isManager ? (
              <>
                <Link
                  href="/record"
                  className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-bold ${
                    pathname.startsWith("/record")
                      ? "bg-[#1B1C4B] text-white"
                      : "text-[#4B526D]"
                  }`}
                >
                  <Mic className="h-5 w-5" />
                  <span>Record</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setManageOpen(true)}
                  className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-bold ${
                    isManageRoute || manageOpen
                      ? "bg-[#FFF4E8] text-[#1B1C4B] ring-1 ring-[#F28C28]"
                      : "text-[#4B526D]"
                  }`}
                >
                  <LayoutGrid className="h-5 w-5" />
                  <span>Manage</span>
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/training"
                  className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-bold ${
                    pathname.startsWith("/training")
                      ? "bg-[#1B1C4B] text-white"
                      : "text-[#4B526D]"
                  }`}
                >
                  <GraduationCap className="h-5 w-5" />
                  <span>Train</span>
                </Link>
                <Link
                  href="/offline"
                  className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-bold ${
                    pathname.startsWith("/offline")
                      ? "bg-[#1B1C4B] text-white"
                      : "text-[#4B526D]"
                  }`}
                >
                  <CloudOff className="h-5 w-5" />
                  <span>Offline</span>
                </Link>
              </>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}

export function OnlineStatusDot({ online }: { online: boolean }) {
  return online ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
      <Wifi className="h-3.5 w-3.5" />
      Online
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-800 ring-1 ring-red-200">
      <WifiOff className="h-3.5 w-3.5" />
      Offline
    </span>
  );
}
