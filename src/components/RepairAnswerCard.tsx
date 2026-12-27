"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Languages,
  Pause,
  Phone,
  Play,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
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
  needs_review?: boolean;
  review_reason?: string | null;
  is_dangerous?: boolean;
  danger_blocked?: boolean;
  danger_warning?: string | null;
  danger_contact_name?: string | null;
  danger_contact_phone?: string | null;
  original: {
    symptom: string | null;
    cause: string | null;
    fix: string | null;
    noticed_first?: string | null;
    ruled_out?: string | null;
    beginner_pitfall?: string | null;
    transcript: string;
    audio_url: string | null;
    sound_audio_url?: string | null;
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
  machineId,
  machineName,
  queryText,
  showBetaFeedback = false,
}: {
  match: AskMatchCardData;
  lang: LangCode;
  index: number;
  machineId?: string;
  machineName?: string;
  queryText?: string;
  showBetaFeedback?: boolean;
}) {
  const cfg = getLangConfig(lang);
  const srcCfg = getLangConfig(match.source_language);
  const [showOriginal, setShowOriginal] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [outcome, setOutcome] = useState<
    "worked" | "not_this" | "submitted" | null
  >(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectBusy, setRejectBusy] = useState(false);
  const [rejectErr, setRejectErr] = useState<string | null>(null);

  const playUrl = match.translated?.tts_audio_url || match.original.audio_url;

  const togglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  };

  const submitRejection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!machineId || rejectReason.trim().length < 3) {
      setRejectErr("Please explain why this fix did not match.");
      return;
    }
    setRejectBusy(true);
    setRejectErr(null);
    try {
      const res = await fetch("/api/ask/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          machine_id: machineId,
          repair_id: match.repair_id,
          record_code: match.record_code,
          query_text: queryText?.trim() || "Match rejected",
          reason: rejectReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRejectErr(data.error || "Could not send note.");
        return;
      }
      setOutcome("submitted");
    } catch {
      setRejectErr("Network error. Please retry.");
    } finally {
      setRejectBusy(false);
    }
  };

  // SERVER-LOCKED DANGER STOP CARD: only warning & who to call.
  if (match.danger_blocked) {
    const contactName =
      match.danger_contact_name || match.technician_name || "Senior Technician";
    const contactPhone = match.danger_contact_phone || null;
    return (
      <article className="overflow-hidden rounded-2xl border-2 border-red-700 bg-red-50">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-red-700 px-4 py-3 text-white">
          <span className="inline-flex items-center gap-2 text-base font-extrabold uppercase tracking-wide">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            Danger Stop
          </span>
          <span className="rounded-lg bg-white/20 px-2.5 py-0.5 text-xs font-extrabold">
            {match.record_code}
          </span>
        </div>
        <div className="space-y-4 p-4">
          {machineName && (
            <div className="text-sm font-bold text-red-900">{machineName}</div>
          )}
          <p className="text-base font-extrabold leading-relaxed text-red-950">
            {match.danger_warning ||
              "This repair is marked high-risk. Do not attempt without training."}
          </p>
          <div className="rounded-xl border border-red-200 bg-white p-4">
            <div className="text-xs font-bold uppercase tracking-wide text-slate-600">
              Who to call
            </div>
            <div className="mt-1 text-lg font-extrabold text-[#1B1C4B]">
              {contactName}
            </div>
            {contactPhone ? (
              <a
                href={`tel:${contactPhone.replace(/[^+\d]/g, "")}`}
                className="mt-3 flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-red-700 px-4 text-base font-extrabold text-white"
              >
                <Phone className="h-5 w-5" />
                Call {contactPhone}
              </a>
            ) : (
              <p className="mt-1 text-sm font-semibold text-slate-700">
                Contact your workshop owner or senior technician immediately.
              </p>
            )}
          </div>
          <p className="text-xs font-semibold text-red-900">
            Steps, audio, and translations are locked for untrained workers.
          </p>
        </div>
      </article>
    );
  }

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
    ? rawParts
        .replace(/`/g, "")
        .replace(/\s+,/g, ",")
        .replace(/\s{2,}/g, " ")
        .trim()
    : null;

  return (
    <article className="overflow-hidden rounded-2xl border border-[#E2E5EF] bg-white">
      {/* 1. Machine + Expert + Record Code */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E2E5EF] bg-[#F8F8FB] px-4 py-3">
        <div className="min-w-0">
          <div className="text-base font-extrabold leading-snug text-[#1B1C4B]">
            {machineName || "Workshop Machine"}
          </div>
          <div className="mt-0.5 text-sm font-medium text-[#4B526D]">
            Expert: <b className="text-[#1B1C4B]">{match.technician_name}</b>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-lg bg-[#1B1C4B] px-2.5 py-1 text-xs font-extrabold text-white">
            {match.record_code}
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2 py-1 text-xs font-bold text-emerald-900">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Approved
          </span>
          {match.is_sample && (
            <span className="rounded-lg bg-amber-100 px-2 py-1 text-xs font-bold text-amber-900">
              {cfg.ui.sampleBadge}
            </span>
          )}
        </div>
      </div>

      <div className="space-y-4 p-4">
        {/* Fading Knowledge Warning */}
        {match.needs_review && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-semibold text-amber-950">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <div className="font-extrabold">Needs technician review</div>
              <p className="mt-0.5 font-medium leading-relaxed">
                {match.review_reason ||
                  "A part or machine change was logged after this repair."}
              </p>
            </div>
          </div>
        )}

        {/* 2. Fix (primary content) */}
        <div className="rounded-xl border border-[#1B1C4B]/15 bg-[#F8F8FB] p-4">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wide text-[#1B1C4B]">
              Fix
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#4B526D]">
              <Languages className="h-3.5 w-3.5" />
              {srcCfg.shortLabel} → {cfg.shortLabel}
            </span>
          </div>
          <p className="text-base font-bold leading-relaxed text-[#11132B]">
            {displayFix || displaySymptom || "No fix text recorded."}
          </p>
        </div>

        {/* 3. Large Play Button */}
        {playUrl ? (
          <div className="space-y-2">
            <audio
              ref={audioRef}
              src={playUrl}
              onPlay={() => setPlaying(true)}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
              autoPlay={index === 0 && Boolean(match.translated?.tts_audio_url)}
              className="hidden"
            />
            <button
              type="button"
              onClick={togglePlay}
              className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-xl bg-[#1B1C4B] px-4 text-base font-extrabold text-white"
            >
              {playing ? (
                <>
                  <Pause className="h-5 w-5 text-[#F28C28]" />
                  Pause voice guide
                </>
              ) : (
                <>
                  <Play className="h-5 w-5 fill-[#F28C28] text-[#F28C28]" />
                  Play ({match.translated?.tts_audio_url ? cfg.nativeLabel : srcCfg.nativeLabel})
                </>
              )}
            </button>
          </div>
        ) : match.tts_failed ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm font-medium text-amber-950">
            Voice playback is temporarily unavailable — please read the fix
            above.
          </div>
        ) : null}

        {match.translation_failed && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm font-medium text-amber-950">
            Translation unavailable — showing original {srcCfg.label} record.
          </div>
        )}

        {/* 4. Worked / Not this */}
        <div className="space-y-2 pt-1">
          {outcome === "worked" ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center text-base font-extrabold text-emerald-900">
              Glad it worked!
            </div>
          ) : outcome === "submitted" ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-center text-sm font-bold text-amber-950">
              Saved for owner review before affecting future matching.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setOutcome("worked")}
                className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border-2 border-emerald-700 bg-emerald-50 px-3 text-base font-extrabold text-emerald-900"
              >
                <ThumbsUp className="h-5 w-5" />
                Worked
              </button>
              <button
                type="button"
                onClick={() => setOutcome("not_this")}
                className="flex min-h-[52px] items-center justify-center gap-2 rounded-xl border-2 border-[#1B1C4B] bg-white px-3 text-base font-extrabold text-[#1B1C4B]"
              >
                <ThumbsDown className="h-5 w-5" />
                Not this
              </button>
            </div>
          )}

          {outcome === "not_this" && (
            <form
              onSubmit={submitRejection}
              className="space-y-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5"
            >
              <label
                htmlFor={`reject-${match.repair_id}`}
                className="block text-sm font-bold text-[#1B1C4B]"
              >
                Why is this not the right fix?
              </label>
              <input
                id={`reject-${match.repair_id}`}
                type="text"
                required
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Different noise, motor stopped completely"
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#11132B]"
              />
              {rejectErr && (
                <p className="text-sm font-semibold text-red-700">{rejectErr}</p>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setOutcome(null)}
                  className="min-h-[48px] flex-1 rounded-xl border border-slate-300 bg-white text-sm font-bold text-[#4B526D]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rejectBusy}
                  className="min-h-[48px] flex-[2] rounded-xl bg-[#1B1C4B] text-sm font-bold text-white disabled:opacity-60"
                >
                  {rejectBusy ? "Sending…" : "Send to Owner"}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* 5. Secondary Details (collapsed by default to keep result focused) */}
        <div className="space-y-2 border-t border-[#E2E5EF] pt-3">
          <button
            type="button"
            onClick={() => setShowDetails((s) => !s)}
            className="flex min-h-[48px] w-full items-center justify-between rounded-xl bg-[#F8F8FB] px-3.5 text-sm font-bold text-[#1B1C4B]"
          >
            <span>More details & expert notes</span>
            {showDetails ? (
              <ChevronUp className="h-5 w-5" />
            ) : (
              <ChevronDown className="h-5 w-5" />
            )}
          </button>

          {showDetails && (
            <div className="space-y-3 rounded-xl border border-[#E2E5EF] p-3.5 text-sm">
              {displaySymptom && (
                <div>
                  <span className="text-xs font-bold uppercase tracking-wide text-[#4B526D]">
                    Symptom
                  </span>
                  <p className="font-semibold leading-relaxed text-[#11132B]">
                    {displaySymptom}
                  </p>
                </div>
              )}
              {displayCause && (
                <div>
                  <span className="text-xs font-bold uppercase tracking-wide text-[#4B526D]">
                    Cause
                  </span>
                  <p className="leading-relaxed text-[#11132B]">
                    {displayCause}
                  </p>
                </div>
              )}
              {(displayNoticed || displayRuledOut || displayPitfall) && (
                <div className="space-y-2 rounded-xl bg-[#F8F8FB] p-3">
                  <div className="text-xs font-extrabold uppercase tracking-wide text-[#1B1C4B]">
                    Expert&apos;s notes
                  </div>
                  {displayNoticed && (
                    <p className="leading-relaxed">
                      <b className="text-[#1B1C4B]">Noticed first:</b>{" "}
                      {displayNoticed}
                    </p>
                  )}
                  {displayRuledOut && (
                    <p className="leading-relaxed">
                      <b className="text-[#1B1C4B]">Ruled out:</b>{" "}
                      {displayRuledOut}
                    </p>
                  )}
                  {displayPitfall && (
                    <p className="leading-relaxed">
                      <b className="text-[#9A3412]">Beginner watch-out:</b>{" "}
                      {displayPitfall}
                    </p>
                  )}
                </div>
              )}
              <div className="flex flex-wrap gap-2 text-xs font-semibold text-[#4B526D]">
                {displayParts && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#F1F2F7] px-2.5 py-1.5">
                    <Wrench className="h-3.5 w-3.5" />
                    {displayParts}
                  </span>
                )}
                {match.downtime_minutes !== null && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#F1F2F7] px-2.5 py-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    {match.downtime_minutes} min
                  </span>
                )}
              </div>
              {match.original.sound_audio_url && (
                <div className="rounded-xl bg-[#F8F8FB] p-3">
                  <div className="mb-1.5 flex items-center gap-1.5 text-xs font-extrabold text-[#1B1C4B]">
                    <Volume2 className="h-4 w-4 text-[#F28C28]" />
                    Machine sound (playback only — no diagnosis)
                  </div>
                  <audio
                    src={match.original.sound_audio_url}
                    controls
                    className="w-full"
                  />
                </div>
              )}
            </div>
          )}

          {/* Original Audio & Transcript */}
          <button
            type="button"
            onClick={() => setShowOriginal((s) => !s)}
            className="flex min-h-[48px] w-full items-center justify-between rounded-xl px-3.5 text-sm font-bold text-[#4B526D] hover:bg-[#F8F8FB]"
          >
            <span>
              {cfg.ui.originalAudio} ({srcCfg.nativeLabel})
            </span>
            {showOriginal ? (
              <ChevronUp className="h-5 w-5" />
            ) : (
              <ChevronDown className="h-5 w-5" />
            )}
          </button>

          {showOriginal && (
            <div className="space-y-2 rounded-xl bg-[#F8F8FB] p-3">
              {match.original.audio_url ? (
                <audio
                  src={match.original.audio_url}
                  controls
                  className="w-full"
                />
              ) : (
                <div className="text-xs italic text-[#4B526D]">
                  No original voice clip attached to this sample record.
                </div>
              )}
              <p className="text-sm leading-relaxed text-[#11132B]">
                “{match.original.transcript}”
              </p>
            </div>
          )}
        </div>

        <BetaFeedbackBar
          enabled={showBetaFeedback}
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
