"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  CloudOff,
  GraduationCap,
  Home,
  LogOut,
  Mic,
  Package,
  ShieldCheck,
  Wifi,
  WifiOff,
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

  const navItems = [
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

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col">
      {/* Premium Glass Top Navbar */}
      <header className="no-print sticky top-0 z-40 border-b border-[#141845]/10 bg-white/88 px-3.5 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] backdrop-blur-xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            {backHref ? (
              <Link
                href={backHref}
                aria-label="Back"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#141845]/10 bg-[#f6f5f1] text-[#141845] transition hover:bg-white active:scale-95"
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>
            ) : (
              <Link
                href="/"
                className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white p-1 shadow-sm ring-1 ring-[#141845]/10"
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
              <div className="truncate text-[15px] font-black tracking-tight text-[#141845]">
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
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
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
            <div className="flex items-center rounded-xl border border-[#141845]/10 bg-[#f2f1ec] p-0.5">
              {QUICK_HEADER_LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => {
                    onLangChange(l.code);
                    try {
                      localStorage.setItem("aasaan_lang", l.code);
                    } catch {
                      // ignore
                    }
                  }}
                  className={`rounded-lg px-2 py-1 text-[11px] font-extrabold transition ${
                    lang === l.code
                      ? "bg-[#141845] text-white shadow-sm"
                      : "text-slate-600 hover:text-[#141845]"
                  }`}
                >
                  {l.shortLabel}
                </button>
              ))}
              <select
                aria-label="Choose any Indian language"
                value={lang}
                onChange={(e) => {
                  const next = e.target.value as LangCode;
                  onLangChange(next);
                  try {
                    localStorage.setItem("aasaan_lang", next);
                  } catch {
                    // ignore
                  }
                }}
                title={`All ${LANGUAGE_LIST.length} Indian languages`}
                className={`ml-0.5 max-w-[66px] cursor-pointer rounded-lg border-0 bg-transparent px-1 py-1 text-[10px] font-extrabold outline-none transition ${
                  !["ta-IN", "hi-IN", "en-IN"].includes(lang)
                    ? "bg-[#141845] text-white shadow-sm"
                    : "text-slate-600 hover:text-[#141845]"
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

            {user && (
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Logout"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#141845]/10 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-[#141845] active:scale-95"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Subtle offline banner when disconnected */}
        {!online && (
          <div className="mt-2 flex items-center justify-between rounded-xl bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-950 ring-1 ring-amber-300">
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

      <main className="animate-fade-up flex-1 px-4 pb-28 pt-4">
        {children}
      </main>

      {/* Persistent Launch-Quality Bottom Navigation Bar */}
      {user && (
        <nav
          aria-label="Primary navigation"
          className="no-print fixed bottom-0 left-1/2 z-40 w-full max-w-xl -translate-x-1/2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        >
          <div className="flex items-center justify-around rounded-2xl border border-[#141845]/12 bg-white/92 px-1.5 py-1.5 shadow-[0_12px_36px_-10px_rgba(16,19,42,0.28)] backdrop-blur-xl">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex min-w-[58px] flex-col items-center gap-0.5 rounded-xl px-2.5 py-1.5 transition active:scale-95 ${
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
          </div>
        </nav>
      )}
    </div>
  );
}

export function OnlineStatusDot({ online }: { online: boolean }) {
  return online ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 ring-1 ring-emerald-200">
      <Wifi className="h-3 w-3" />
      Online
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-extrabold text-red-700 ring-1 ring-red-200">
      <WifiOff className="h-3 w-3" />
      Offline
    </span>
  );
}
