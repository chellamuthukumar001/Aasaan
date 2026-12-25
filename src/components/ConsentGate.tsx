"use client";

import { Mic, Shield } from "lucide-react";
import { getLangConfig, type LangCode } from "@/lib/languages";

interface ConsentGateProps {
  lang: LangCode;
  onAccept: () => void;
  onTypeInstead?: () => void;
}

export function ConsentGate({
  lang,
  onAccept,
  onTypeInstead,
}: ConsentGateProps) {
  const cfg = getLangConfig(lang);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#1e3a5f]">
          <Shield className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-extrabold text-slate-900">
          {cfg.ui.consentTitle}
        </h2>
      </div>
      <p className="mt-3 text-sm leading-relaxed text-slate-600">
        {cfg.ui.consentBody}
      </p>
      <div className="mt-5 flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onAccept}
          className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1e3a5f] px-4 text-base font-bold text-white shadow-sm transition hover:bg-[#152b47] active:scale-[0.98]"
        >
          <Mic className="h-5 w-5" />
          {cfg.ui.consentButton}
        </button>
        {onTypeInstead && (
          <button
            type="button"
            onClick={onTypeInstead}
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            {cfg.ui.typeInstead}
          </button>
        )}
      </div>
    </div>
  );
}
