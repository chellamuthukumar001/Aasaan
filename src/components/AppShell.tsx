"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, LogOut, ShieldCheck, Wrench } from "lucide-react";
import {
  getLangConfig,
  LANGUAGE_LIST,
  type LangCode,
} from "@/lib/languages";
import type { SessionUser } from "@/lib/types";

interface AppShellProps {
  user: SessionUser | null;
  lang: LangCode;
  onLangChange: (lang: LangCode) => void;
  title?: string;
  backHref?: string;
  children: React.ReactNode;
}

export function AppShell({
  user,
  lang,
  onLangChange,
  title,
  backHref,
  children,
}: AppShellProps) {
  const router = useRouter();
  const cfg = getLangConfig(lang);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col bg-[#f7f6f2]">
      <header className="no-print sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 px-4 py-3 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            {backHref ? (
              <Link
                href={backHref}
                aria-label="Back"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 active:scale-95"
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1e3a5f] text-white shadow-sm">
                <Wrench className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="truncate text-base font-extrabold tracking-tight text-slate-900">
                {title || `${cfg.ui.appName} · Aasaan`}
              </div>
              {user && (
                <div className="flex items-center gap-1.5 truncate text-xs text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span className="font-semibold text-slate-700">
                    {user.workshopCode}
                  </span>
                  <span>·</span>
                  <span className="capitalize">{user.role}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <div className="flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
              {LANGUAGE_LIST.map((l) => (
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
                  className={`rounded-lg px-2 py-1 text-xs font-bold transition ${
                    lang === l.code
                      ? "bg-[#1e3a5f] text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {l.shortLabel}
                </button>
              ))}
            </div>
            {user && (
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Logout"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 active:scale-95"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 pb-10 pt-4">{children}</main>
    </div>
  );
}
