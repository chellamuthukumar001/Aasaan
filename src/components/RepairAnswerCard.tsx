"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Languages,
  Volume2,
  Wrench,
} from "lucide-react";
import { getLangConfig, type LangCode } from "@/lib/languages";
import { BetaFeedbackBar } from "./BetaFeedbackBar";

export interface AskMatchCardData {
  repair_id: string;
  record_code: string;
  confidence: "high" | "medium" | "low";
  match_probability?: number;
  reason: string;
  source_language: string;
  reply_language: LangCode;
  technician_name: string;
  downtime_minutes: number | null;
  parts: string[];
  created_at: string;
  is_sample: boolean;
  original: {
    symptom: string | null;
    cause: string | null;
    fix: string | null;
    noticed_first?: string | null;
    ruled_out?: string | null;
    beginner_pitfall?: string | null;
    transcript: string;
    audio_url: string | null;
  };
  translated: {
    symptom: string | null;
    cause: string | null;
    fix: string | null;
    parts: string | null;
    noticed_first?: string | null;
    ruled_out?: string | null;
    beginner_pitfall?: string | null;
    safety: string;
    tts_audio_url: string | null;
  } | null;
  translation_failed: boolean;
  tts_failed: boolean;
  match_request_id?: string | null;
  match_model?: string | null;
}

export function RepairAnswerCard({
  match,
  lang,
  index,
}: {
  match: AskMatchCardData;
  lang: LangCode;
  index: number;
}) {
  const cfg = getLangConfig(lang);
  const srcCfg = getLangConfig(match.source_language);
  const [showOriginal, setShowOriginal] = useState(index === 0);

  const displaySymptom = match.translated?.symptom || match.original.symptom;
  const displayCause = match.translated?.cause || match.original.cause;
  const displayFix = match.translated?.fix || match.original.fix;
  const displayNoticed =
    match.translated?.noticed_first || match.original.noticed_first || null;
  const displayRuledOut =
    match.translated?.ruled_out || match.original.ruled_out || null;
  const displayPitfall =
    match.translated?.beginner_pitfall || match.original.beginner_pitfall || null;
  const rawParts =
    match.translated?.parts ||
    (match.parts.length > 0 ? match.parts.join(", ") : null);
  const displayParts = rawParts
    ? rawParts.replace(/`/g, "").replace(/\s+,/g, ",").replace(/\s{2,}/g, " ").trim()
    : null;

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-lg bg-[#1e3a5f] px-2.5 py-1 text-xs font-extrabold tracking-wide text-white">
            {match.record_code}
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Approved
          </span>
          {typeof match.match_probability === "number" && (
            <span className="rounded-lg bg-indigo-50 px-2 py-0.5 text-[10px] font-extrabold text-indigo-800 ring-1 ring-indigo-200">
              Prism {Math.round(match.match_probability * 100)}%
            </span>
          )}
          {match.is_sample && (
            <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
              {cfg.ui.sampleBadge}
            </span>
          )}
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
          <Languages className="h-3.5 w-3.5" />
          {srcCfg.shortLabel} → {cfg.shortLabel}
        </span>
      </div>

      <div className="space-y-3 p-4">
        {/* Spoken translated audio (Bulbul TTS) */}
        {match.translated?.tts_audio_url ? (
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3">
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold text-[#1e3a5f]">
              <Volume2 className="h-4 w-4" />
              {cfg.ui.translatedAudio} ({cfg.nativeLabel})
            </div>
            <audio
              src={match.translated.tts_audio_url}
              controls
              autoPlay={index === 0}
              className="w-full"
            />
          </div>
        ) : !cfg.supportsTts ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700">
            Translated text is shown in {cfg.label} ({cfg.nativeLabel}). Spoken
            TTS playback on Bulbul covers 11 core languages — play the original
            audio below if needed.
          </div>
        ) : match.tts_failed ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
            Voice playback is temporarily unavailable — read the steps below or
            play the original audio.
          </div>
        ) : null}

        {match.translation_failed && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
            Translation service failed — showing original {srcCfg.label} record.
          </div>
        )}

        {/* Structured fix content */}
        <div className="space-y-2.5 text-sm">
          {displaySymptom && (
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Symptom
              </span>
              <p className="font-semibold text-slate-900">{displaySymptom}</p>
            </div>
          )}
          {displayCause && (
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                Cause
              </span>
              <p className="text-slate-800">{displayCause}</p>
            </div>
          )}
          {displayFix && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-emerald-800">
                Fix (from {match.record_code})
              </span>
              <p className="mt-0.5 font-semibold leading-relaxed text-slate-900">
                {displayFix}
              </p>
            </div>
          )}
          {(displayNoticed || displayRuledOut || displayPitfall) && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
              <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#1B1C4B]">
                Expert Notes
              </span>
              {displayNoticed && (
                <p className="leading-relaxed text-slate-800">
                  <b className="text-[#1B1C4B]">Noticed first:</b>{" "}
                  {displayNoticed}
                </p>
              )}
              {displayRuledOut && (
                <p className="leading-relaxed text-slate-800">
                  <b className="text-[#1B1C4B]">Ruled out:</b>{" "}
                  {displayRuledOut}
                </p>
              )}
              {displayPitfall && (
                <p className="leading-relaxed text-slate-800">
                  <b className="text-[#9a3412]">Beginner watch-out:</b>{" "}
                  {displayPitfall}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Meta pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-600">
          {displayParts && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold">
              <Wrench className="h-3.5 w-3.5" />
              {displayParts}
            </span>
          )}
          {match.downtime_minutes !== null && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 font-semibold">
              <Clock className="h-3.5 w-3.5" />
              {match.downtime_minutes} min
            </span>
          )}
          <span className="ml-auto text-[11px] text-slate-500">
            By {match.technician_name}
          </span>
        </div>

        {/* Original Tamil/Source Audio & Transcript */}
        <div className="border-t border-slate-100 pt-2">
          <button
            type="button"
            onClick={() => setShowOriginal((s) => !s)}
            className="flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
          >
            <span>
              {cfg.ui.originalAudio} & Transcript ({srcCfg.nativeLabel})
            </span>
            {showOriginal ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>

          {showOriginal && (
            <div className="mt-2 space-y-2 rounded-xl bg-slate-50 p-3">
              {match.original.audio_url ? (
                <audio
                  src={match.original.audio_url}
                  controls
                  className="w-full"
                />
              ) : (
                <div className="text-[11px] italic text-slate-500">
                  No original voice clip attached to this sample record.
                </div>
              )}
              <p className="text-xs leading-relaxed text-slate-700">
                “{match.original.transcript}”
              </p>
            </div>
          )}
        </div>

        <BetaFeedbackBar
          capability="match"
          model={match.match_model}
          requestId={match.match_request_id}
          repairCode={match.record_code}
          label="Beta test: rate this match & translation"
        />
      </div>
    </article>
  );
}
