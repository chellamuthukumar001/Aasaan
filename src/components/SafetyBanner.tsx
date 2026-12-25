"use client";

import { AlertTriangle } from "lucide-react";
import { getLangConfig, SAFETY_BANNER_TEXT, type LangCode } from "@/lib/languages";

interface SafetyBannerProps {
  lang: LangCode;
  localizedOverride?: string | null;
}

export function SafetyBanner({ lang, localizedOverride }: SafetyBannerProps) {
  const cfg = getLangConfig(lang);
  const sub = localizedOverride || (lang !== "en-IN" ? cfg.safetyMessage : null);

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-2xl border-2 border-orange-500 bg-orange-50 px-4 py-3 text-orange-950 shadow-sm"
    >
      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <div>
        <div className="text-sm font-extrabold uppercase tracking-wide text-orange-900">
          {SAFETY_BANNER_TEXT}
        </div>
        {sub && sub !== SAFETY_BANNER_TEXT && (
          <div className="mt-0.5 text-sm font-semibold text-orange-800">
            {sub}
          </div>
        )}
      </div>
    </div>
  );
}
