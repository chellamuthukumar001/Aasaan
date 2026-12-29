"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CalendarClock,
  CheckSquare,
  CloudOff,
  FileScan,
  FileText,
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
  Settings,
  ShieldCheck,
  Users,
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
  const [moreOpen, setMoreOpen] = useState(false);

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

  const mobileNavItems = [
    { href: "/", label: "Home", icon: Home, match: (p: string) => p === "/" },
    {
      href: user?.role === "worker" ? "/ask" : "/record",
      label:
        pathname.startsWith("/ask") || user?.role === "worker"
          ? "Ask"
          : "Record",
      icon: Mic,
      match: (p: string) => p.startsWith("/record") || p.startsWith("/ask"),
    },
    {
      href: "/parts",
      label: "Parts",
      icon: Package,
      match: (p: string) => p.startsWith("/parts"),
    },
    {
      href: "/training",
      label: "Train",
      icon: GraduationCap,
      match: (p: string) => p.startsWith("/training"),
    },
    {
      href: "/insights",
      label: "Insights",
      icon: BarChart3,
      match: (p: string) =>
        p.startsWith("/insights") || p.startsWith("/approve"),
    },
  ];

  const sidebarPrimary = [
    { href: "/", label: "Home", icon: Home, match: (p: string) => p === "/" },
    {
      href: "/record",
      label: "Record a Fix",
      icon: Mic,
      match: (p: string) => p.startsWith("/record"),
    },
    {
      href: "/ask",
      label: "Ask Aasaan",
      icon: MessageSquareText,
      match: (p: string) => p.startsWith("/ask"),
    },
    {
      href: "/machines",
      label: "Machines & QR",
      icon: QrCode,
      match: (p: string) => p.startsWith("/machines"),
    },
    {
      href: "/approve",
      label: "Owner Approval",
      icon: CheckSquare,
      match: (p: string) => p.startsWith("/approve"),
    },
  ];

  const sidebarTools = [
    {
      href: "/insights",
      label: "Insights",
      icon: BarChart3,
      match: (p: string) => p.startsWith("/insights"),
    },
    {
      href: "/parts",
      label: "Spare Parts",
      icon: Package,
      match: (p: string) => p.startsWith("/parts"),
    },
    {
      href: "/training",
      label: "Training Mode",
      icon: GraduationCap,
      match: (p: string) => p.startsWith("/training"),
    },
    {
      href: "/logbook",
      label: "Scan Logbook",
      icon: FileScan,
      match: (p: string) => p.startsWith("/logbook"),
    },
    {
      href: "/offline",
      label: "Offline Queue",
      icon: CloudOff,
      badge: offlineCount > 0 ? offlineCount : undefined,
      match: (p: string) => p.startsWith("/offline"),
    },
    {
      href: "/beta",
      label: "Sarvam Beta Lab",
      icon: FlaskConical,
      match: (p: string) => p.startsWith("/beta"),
    },
    ...(user?.role !== "worker"
      ? [
          {
            href: "/pm",
            label: "PM Reminders",
            icon: CalendarClock,
            match: (p: string) => p.startsWith("/pm"),
          },
          {
            href: "/report",
            label: "ISO Report / PDF",
            icon: FileText,
            match: (p: string) => p.startsWith("/report"),
          },
          {
            href: "/certs",
            label: "Certificates",
            icon: Award,
            match: (p: string) => p.startsWith("/certs"),
          },
          {
            href: "/packs",
            label: "Starter Packs",
            icon: BookOpen,
            match: (p: string) => p.startsWith("/packs"),
          },
          {
            href: "/changes",
            label: "Changes & Review",
            icon: FileScan,
            match: (p: string) => p.startsWith("/changes"),
          },
          {
            href: "/retire",
            label: "Retirement Mode",
            icon: Mic,
            match: (p: string) => p.startsWith("/retire"),
          },
        ]
      : []),
    ...(user?.role === "owner"
      ? [
          {
            href: "/admin",
            label: "Staff Admin",
            icon: Users,
            match: (p: string) => p.startsWith("/admin"),
          },
          {
            href: "/audit",
            label: "Audit Log",
            icon: ShieldCheck,
            match: (p: string) => p.startsWith("/audit"),
          },
          {
            href: "/fleet",
            label: "Multi-Plant Fleet",
            icon: Building2,
            match: (p: string) => p.startsWith("/fleet"),
          },
          {
            href: "/settings",
            label: "Settings & Billing",
            icon: Settings,
            match: (p: string) => p.startsWith("/settings"),
          },
        ]
      : []),
  ];

  return (
    <div className="flex min-h-screen w-full">
      {/* Full-Screen Desktop Glass Sidebar Rail (lg+) */}
      {user && (
        <aside className="no-print glass-rail sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between p-4 lg:flex">
          <div className="space-y-5 overflow-y-auto pr-1">
            <Link
              href="/"
              className="flex items-center gap-3 rounded-2xl p-1.5 transition hover:bg-white/60"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white p-1.5 shadow-sm ring-1 ring-[#141845]/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo.png"
                  alt="Aasaan logo"
                  className="h-full w-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="truncate text-base font-black tracking-tight text-[#141845]">
                  {cfg.ui.appName} · Aasaan
                </div>
                <div className="truncate text-[10px] font-bold uppercase tracking-wider text-[#f5820d]">
                  23 Indian Languages
                </div>
              </div>
            </Link>

            <nav className="space-y-1" aria-label="Core workspace">
              <div className="px-2.5 pb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">
                Workspace
              </div>
              {sidebarPrimary.map((item) => {
                const Icon = item.icon;
                const active = item.match(pathname);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-bold transition ${
                      active
                        ? "bg-[#141845] text-white shadow-md shadow-[#141845]/20"
                        : "text-slate-600 hover:bg-white/80 hover:text-[#141845]"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-[#f5820d]" : "text-slate-500"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <nav className="space-y-1" aria-label="Tools and AI labs">
              <div className="px-2.5 pb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">
                Tools & AI
              </div>
              {sidebarTools.map((item) => {
                const Icon = item.icon;
                const active = item.match(pathname);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13px] font-bold transition ${
                      active
                        ? "bg-[#141845] text-white shadow-md shadow-[#141845]/20"
                        : "text-slate-600 hover:bg-white/80 hover:text-[#141845]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? "text-[#f5820d]" : "text-slate-500"
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && (
                      <span className="rounded-full bg-[#f5820d] px-1.5 py-0.5 text-[10px] font-black text-white">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="space-y-2 border-t border-[#141845]/10 pt-3">
            <div className="flex items-center gap-2.5 rounded-xl bg-white/70 px-3 py-2 ring-1 ring-[#141845]/8">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-black text-[#141845]">
                  {user.name}
                </div>
                <div className="truncate text-[10px] font-semibold capitalize text-slate-500">
                  {user.workshopCode} · {user.role}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#141845]/10 bg-white/80 px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </aside>
      )}

      {/* Main Content Area (Full-width responsive on desktop, edge-to-edge on mobile) */}
      <div className="flex min-h-screen min-w-0 flex-1 flex-col">
        {/* Clean Sticky Glass Top Navbar */}
        <header className="no-print sticky top-0 z-40 border-b border-[#141845]/8 bg-white/80 px-3.5 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur-xl lg:px-8">
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              {backHref ? (
                <Link
                  href={backHref}
                  aria-label="Back"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#141845]/10 bg-white/90 text-[#141845] transition hover:bg-white active:scale-95"
                >
                  <ArrowLeft className="h-5 w-5" />
                </Link>
              ) : (
                <Link
                  href="/"
                  className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1 shadow-sm ring-1 ring-[#141845]/10 lg:hidden"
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
                <div className="truncate text-[15px] font-black tracking-tight text-[#141845] lg:text-lg">
                  {title || `${cfg.ui.appName} · Aasaan`}
                </div>
                {user && (
                  <div className="flex items-center gap-1.5 truncate text-[11px] text-slate-500">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span className="font-bold text-[#141845]">
                      {user.workshopCode}
                    </span>
                    <span>·</span>
                    <span className="capitalize">{user.role}</span>
                    <span className="hidden sm:inline">· {user.workshopName}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {/* Online indicator (desktop) */}
              <div className="hidden sm:block">
                <OnlineStatusDot online={online} />
              </div>

              {/* Offline status / Queue pill */}
              {(!online || offlineCount > 0) && (
                <Link
                  href="/offline"
                  className={`inline-flex items-center gap-1 rounded-xl px-2 py-1 text-[10px] font-extrabold transition ${
                    !online
                      ? "bg-red-100 text-red-700"
                      : "bg-amber-100 text-amber-900"
                  }`}
                  title="Offline voice notes queue"
                >
                  {!online ? (
                    <WifiOff className="h-3.5 w-3.5" />
                  ) : (
                    <CloudOff className="h-3.5 w-3.5" />
                  )}
                  {offlineCount > 0 ? offlineCount : "Off"}
                </Link>
              )}

              {/* Compact Language Switcher (TA/HI/EN quick pills + all 23 Indian languages dropdown) */}
              <div className="flex items-center rounded-xl border border-[#141845]/10 bg-[#f2f1ec]/90 p-0.5">
                {QUICK_HEADER_LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setAndSaveLang(l.code)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-extrabold transition ${
                      lang === l.code
                        ? "bg-[#141845] text-white shadow-sm"
                        : "text-slate-600 hover:text-[#141845]"
                    }`}
                  >
                    {l.shortLabel}
                  </button>
                ))}
                <div className="relative ml-0.5 flex items-center">
                  <Globe
                    className={`pointer-events-none absolute left-1.5 h-3 w-3 ${
                      !["ta-IN", "hi-IN", "en-IN"].includes(lang)
                        ? "text-[#f5820d]"
                        : "text-slate-500"
                    }`}
                  />
                  <select
                    aria-label="Choose any Indian language"
                    value={lang}
                    onChange={(e) => setAndSaveLang(e.target.value as LangCode)}
                    title={`All ${LANGUAGE_LIST.length} Indian languages`}
                    className={`max-w-[70px] cursor-pointer rounded-lg border-0 py-1 pl-5 pr-1 text-[10px] font-extrabold outline-none transition ${
                      !["ta-IN", "hi-IN", "en-IN"].includes(lang)
                        ? "bg-[#141845] text-white shadow-sm"
                        : "bg-transparent text-slate-600 hover:text-[#141845]"
                    }`}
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
                  aria-label="Logout"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#141845]/10 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-[#141845] active:scale-95 lg:hidden"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {!online && (
            <div className="mx-auto mt-2 flex w-full max-w-5xl items-center justify-between rounded-xl bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-950 ring-1 ring-amber-300">
              <span className="inline-flex items-center gap-1.5">
                <WifiOff className="h-3.5 w-3.5 text-amber-700" />
                Offline mode — voice notes save locally
              </span>
              <Link href="/offline" className="underline">
                Queue ({offlineCount})
              </Link>
            </div>
          )}
        </header>

        <main className="animate-fade-up mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-5 lg:px-8 lg:pb-10 lg:pt-6">
          {children}
        </main>
      </div>

      {/* Mobile "More / Ops" bottom sheet exposing all desktop tools on phones */}
      {user && moreOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-black/40 lg:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="max-h-[75vh] w-full overflow-y-auto rounded-t-3xl border-t border-[#141845]/10 bg-white p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="text-sm font-black text-[#141845]">
                All Workshop Tools
              </div>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMoreOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[...sidebarPrimary, ...sidebarTools]
                .filter((it) => it.href !== "/beta" || user.isBetaTester)
                .map((it) => {
                  const Icon = it.icon;
                  const active = it.match(pathname);
                  return (
                    <Link
                      key={it.href}
                      href={it.href}
                      onClick={() => setMoreOpen(false)}
                      className={`flex min-h-[46px] items-center gap-2.5 rounded-xl border px-3 text-xs font-bold ${
                        active
                          ? "border-[#141845] bg-[#141845] text-white"
                          : "border-slate-200 bg-slate-50 text-[#141845]"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? "text-[#f5820d]" : "text-slate-600"
                        }`}
                      />
                      <span className="truncate">{it.label}</span>
                    </Link>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* Persistent Mobile Floating Bottom Navigation Bar (<lg) */}
      {user && (
        <nav
          aria-label="Primary navigation"
          className="no-print fixed bottom-0 left-1/2 z-40 w-full max-w-xl -translate-x-1/2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"
        >
          <div className="flex items-center justify-around rounded-2xl border border-[#141845]/12 bg-white/92 px-1.5 py-1.5 shadow-[0_12px_36px_-10px_rgba(16,19,42,0.28)] backdrop-blur-xl">
            {mobileNavItems.slice(0, 4).map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex min-w-[54px] flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 transition active:scale-95 ${
                    active
                      ? "bg-[#141845] text-white shadow-sm"
                      : "text-slate-500 hover:bg-slate-100 hover:text-[#141845]"
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 ${active ? "text-[#f5820d]" : ""}`}
                  />
                  <span className="text-[10px] font-extrabold tracking-tight">
                    {item.label}
                  </span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className={`flex min-w-[54px] flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 transition active:scale-95 ${
                moreOpen
                  ? "bg-[#141845] text-white shadow-sm"
                  : "text-slate-500 hover:bg-slate-100 hover:text-[#141845]"
              }`}
            >
              <LayoutGrid className="h-5 w-5" />
              <span className="text-[10px] font-extrabold tracking-tight">
                More
              </span>
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}

export function OnlineStatusDot({ online }: { online: boolean }) {
  return online ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
      <Wifi className="h-3 w-3" />
      Online
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-extrabold text-red-700 ring-1 ring-red-200">
      <WifiOff className="h-3 w-3" />
      Offline
    </span>
  );
}
