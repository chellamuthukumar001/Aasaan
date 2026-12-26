"use client";

import { useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  Clapperboard,
  Download,
  GraduationCap,
  Loader2,
  Send,
  ShieldCheck,
  Volume2,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SafetyBanner } from "@/components/SafetyBanner";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import { VoiceRecorder, type RecordedClip } from "@/components/VoiceRecorder";
import { getDubbingLanguages, type LangCode } from "@/lib/languages";
import { clearClipOffline } from "@/lib/offline-queue";
import type { TrainingAttempt } from "@/lib/types";

interface Scenario {
  repair_id: string;
  record_code: string;
  machine_id: string;
  machine_name: string;
  language: string;
  symptom: string;
  is_sample: boolean;
}

interface EvalResponse {
  attempt: TrainingAttempt;
  approved_answer: {
    record_code: string;
    symptom: string | null;
    cause: string | null;
    fix: string | null;
    parts: string[];
    technician_name: string;
    audio_url: string | null;
  };
}

export default function TrainingPage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [attempts, setAttempts] = useState<TrainingAttempt[]>([]);
  const [selected, setSelected] = useState<Scenario | null>(null);
  const [mode, setMode] = useState<"voice" | "typed">("voice");
  const [clip, setClip] = useState<RecordedClip | null>(null);
  const [answerText, setAnswerText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<EvalResponse | null>(null);
  const [dubTarget, setDubTarget] = useState<LangCode>("hi-IN");
  const [dubBusy, setDubBusy] = useState(false);
  const [dubInfo, setDubInfo] = useState<{
    jobId: string;
    status: string;
    exports: Array<{ export_type: string; target_language: string; status: string; download_url: string | null }>;
  } | null>(null);
  const [dubError, setDubError] = useState<string | null>(null);

  const loadAll = async () => {
    const r = await fetch("/api/training");
    if (r.ok) {
      const d = await r.json();
      setScenarios(d.scenarios || []);
      setAttempts(d.attempts || []);
    }
  };

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetch("/api/training")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d) {
          setScenarios(d.scenarios || []);
          setAttempts(d.attempts || []);
          if (!selected && d.scenarios?.length > 0) {
            setSelected(d.scenarios[0]);
          }
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const submitAnswer = async (text: string) => {
    if (!selected) return;
    const res = await fetch("/api/training", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        repair_id: selected.repair_id,
        worker_answer: text,
        language: lang,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || "Could not evaluate answer.");
      return;
    }
    setResult(data as EvalResponse);
    await loadAll();
  };

  const handleVoiceSubmit = async () => {
    if (!clip || !selected) return;
    setBusy(true);
    setErr(null);
    try {
      const form = new FormData();
      const ext = clip.mimeType.includes("mp4") ? "m4a" : "webm";
      form.append("file", clip.blob, `train.${ext}`);
      form.append("language", lang);
      form.append("purpose", "ask");
      form.append("consent", "true");

      const sttRes = await fetch("/api/repairs/transcribe", {
        method: "POST",
        body: form,
      });
      const stt = await sttRes.json();
      if (!sttRes.ok) {
        setErr(stt.error || "Could not transcribe. Please retry or type.");
        setBusy(false);
        return;
      }
      setAnswerText(stt.transcript);
      await submitAnswer(stt.transcript);
      await clearClipOffline("training-draft");
    } catch {
      setErr("Network error. Your clip is saved — retry when online.");
    } finally {
      setBusy(false);
    }
  };

  const handleTypedSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (answerText.trim().length < 3) {
      setErr("Explain what you would check first.");
      return;
    }
    setBusy(true);
    setErr(null);
    try {
      await submitAnswer(answerText.trim());
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateDub = async () => {
    if (!selected) return;
    setDubBusy(true);
    setDubError(null);
    setDubInfo(null);
    try {
      const res = await fetch("/api/studio/dub", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repair_id: selected.repair_id, target_lang: dubTarget }),
      });
      const data = await res.json();
      if (!res.ok) {
        setDubError(data.error || "Could not start Content Studio dubbing job.");
        return;
      }
      setDubInfo({ jobId: data.job_id, status: data.status, exports: [] });
    } catch {
      setDubError("Network error while calling Content Studio API.");
    } finally {
      setDubBusy(false);
    }
  };

  const handlePollDub = async () => {
    if (!dubInfo) return;
    setDubBusy(true);
    try {
      const res = await fetch(`/api/studio/dub/${encodeURIComponent(dubInfo.jobId)}`);
      const data = await res.json();
      if (!res.ok) {
        setDubError(data.error || "Could not check job status.");
        return;
      }
      setDubInfo({
        jobId: dubInfo.jobId,
        status: data.liveStatus || "in_progress",
        exports: data.exports || [],
      });
    } finally {
      setDubBusy(false);
    }
  };

  if (loading || !user) {
    return <VideoLoader label="Loading training drills…" />;
  }

  return (
    <AppShell
      user={user}
      lang={lang}
      onLangChange={setLang}
      title="Training Mode"
      backHref="/"
    >
      <div className="space-y-4">
        <div className="hero-brand rounded-3xl p-5 text-white shadow-lg">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#f5820d]">
            <GraduationCap className="h-4 w-4" />
            Practice With Real Past Faults
          </div>
          <h2 className="mt-1 text-lg font-black">
            What would you check FIRST?
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-indigo-100/85">
            Speak or type your diagnostic plan before seeing the approved
            technician fix. Great for onboarding new shift workers safely.
          </p>
        </div>

        {/* Scenario Selector */}
        <div className="card-elevated space-y-2 rounded-2xl p-4">
          <label className="text-[11px] font-black uppercase tracking-wide text-slate-500">
            Choose a Past Fault ({scenarios.length})
          </label>
          <select
            value={selected?.repair_id || ""}
            onChange={(e) => {
              const found = scenarios.find((s) => s.repair_id === e.target.value);
              setSelected(found || null);
              setResult(null);
              setAnswerText("");
              setClip(null);
              setErr(null);
            }}
            className="min-h-[46px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-[#141845]"
          >
            {scenarios.map((s) => (
              <option key={s.repair_id} value={s.repair_id}>
                {s.machine_name} ({s.record_code})
              </option>
            ))}
          </select>

          {selected && (
            <div className="mt-2 rounded-2xl bg-[#f6f5f1] p-3.5 ring-1 ring-[#141845]/8">
              <div className="flex items-center justify-between text-[10px] font-extrabold uppercase text-slate-500">
                <span>Fault Scenario · {selected.record_code}</span>
                <span>{selected.language}</span>
              </div>
              <p className="mt-1 text-sm font-extrabold text-[#141845]">
                “{selected.symptom}”
              </p>
            </div>
          )}
        </div>

        {/* Answer Input */}
        {selected && !result && (
          <div className="space-y-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode("voice")}
                className={`flex-1 rounded-xl py-2.5 text-xs font-extrabold transition ${
                  mode === "voice"
                    ? "bg-[#141845] text-white"
                    : "bg-white text-slate-600 ring-1 ring-slate-200"
                }`}
              >
                Speak First Check
              </button>
              <button
                type="button"
                onClick={() => setMode("typed")}
                className={`flex-1 rounded-xl py-2.5 text-xs font-extrabold transition ${
                  mode === "typed"
                    ? "bg-[#141845] text-white"
                    : "bg-white text-slate-600 ring-1 ring-slate-200"
                }`}
              >
                Type Answer
              </button>
            </div>

            {err && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700">
                {err}
              </div>
            )}

            {mode === "voice" ? (
              <div className="space-y-3">
                <VoiceRecorder
                  lang={lang}
                  draftKey="training-draft"
                  externalClip={clip}
                  busy={busy}
                  onClipReady={(c) => {
                    setClip(c);
                    setErr(null);
                  }}
                  onClear={() => setClip(null)}
                  onTypeInstead={() => setMode("typed")}
                />
                {clip && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleVoiceSubmit}
                    className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#f5820d] text-sm font-black text-white shadow-md hover:bg-[#dc730a] disabled:opacity-60"
                  >
                    {busy ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <Send className="h-5 w-5" />
                    )}
                    Check My Answer
                  </button>
                )}
              </div>
            ) : (
              <form
                onSubmit={handleTypedSubmit}
                className="card-elevated space-y-3 rounded-2xl p-4"
              >
                <textarea
                  rows={3}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="First I will isolate power, then inspect..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#f5820d] text-sm font-black text-white"
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  Check My Answer
                </button>
              </form>
            )}
          </div>
        )}

        {/* Evaluation Result */}
        {result && (
          <div className="space-y-3">
            <SafetyBanner lang={lang} />

            <div className="card-elevated space-y-3 rounded-3xl p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Award className="h-6 w-6 text-[#f5820d]" />
                  <span className="text-sm font-black text-[#141845]">
                    Practice Score
                  </span>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-lg font-black ${
                    result.attempt.score >= 70
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {result.attempt.score}/100
                </span>
              </div>

              <div
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold ${
                  result.attempt.safety_mentioned
                    ? "bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200"
                    : "bg-red-50 text-red-700 ring-1 ring-red-200"
                }`}
              >
                {result.attempt.safety_mentioned ? (
                  <ShieldCheck className="h-4 w-4" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                {result.attempt.safety_mentioned
                  ? "Safety power-isolation mentioned!"
                  : "Reminder: always isolate power first."}
              </div>

              <p className="text-sm font-medium leading-relaxed text-slate-800">
                {result.attempt.coach_feedback}
              </p>

              {result.attempt.matched_points.length > 0 && (
                <div>
                  <div className="text-[10px] font-black uppercase text-emerald-700">
                    You Got Right
                  </div>
                  <ul className="mt-1 space-y-1 text-xs text-slate-700">
                    {result.attempt.matched_points.map((pt) => (
                      <li key={pt} className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        {pt}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {result.attempt.missed_points.length > 0 && (
                <div>
                  <div className="text-[10px] font-black uppercase text-amber-700">
                    Also Check Next Time
                  </div>
                  <ul className="mt-1 space-y-1 text-xs text-slate-700">
                    {result.attempt.missed_points.map((pt) => (
                      <li key={pt} className="flex items-center gap-1.5">
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                        {pt}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Reveal real approved fix */}
              <div className="space-y-1.5 rounded-2xl bg-[#f6f5f1] p-3.5 text-xs">
                <div className="font-black uppercase text-[#141845]">
                  Approved Technician Record ({result.approved_answer.record_code})
                </div>
                {result.approved_answer.cause && (
                  <p>
                    <b>Cause:</b> {result.approved_answer.cause}
                  </p>
                )}
                {result.approved_answer.fix && (
                  <p>
                    <b>Fix:</b> {result.approved_answer.fix}
                  </p>
                )}
                {result.approved_answer.parts.length > 0 && (
                  <p>
                    <b>Parts:</b> {result.approved_answer.parts.join(", ")}
                  </p>
                )}
                {result.approved_answer.audio_url && (
                  <div className="pt-1">
                    <div className="mb-1 flex items-center gap-1 text-[10px] font-bold text-slate-500">
                      <Volume2 className="h-3.5 w-3.5" />
                      Original Technician Audio
                    </div>
                    <audio
                      src={result.approved_answer.audio_url}
                      controls
                      className="w-full"
                    />
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setResult(null);
                  setAnswerText("");
                  setClip(null);
                }}
                className="min-h-[46px] w-full rounded-xl bg-[#141845] text-xs font-extrabold text-white"
              >
                Practice Another Fault
              </button>
            </div>
          </div>
        )}

        {/* Step 10: Content Studio Dubbing (turns approved repair into dubbed training clip) */}
        {selected && (user.role === "owner" || user.role === "technician") && (
          <div className="card-elevated space-y-2.5 rounded-2xl p-4">
            <div className="flex items-center gap-2 text-xs font-black text-[#141845]">
              <Clapperboard className="h-4 w-4 text-[#f5820d]" />
              Content Studio — Dubbed Training Clip
            </div>
            <p className="text-[11px] text-slate-500">
              Creates an async dubbed audio & subtitle training clip via{" "}
              <code>POST /dubbing/jobs</code> from <b>{selected.record_code}</b>.
            </p>
            <div className="flex gap-2">
              <select
                value={dubTarget}
                onChange={(e) => setDubTarget(e.target.value as LangCode)}
                className="min-h-[40px] max-w-[165px] rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-900"
              >
                {getDubbingLanguages().map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label} ({l.nativeLabel})
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={dubBusy}
                onClick={handleGenerateDub}
                className="flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#141845] text-xs font-extrabold text-white disabled:opacity-60"
              >
                {dubBusy ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#f5820d]" />
                ) : (
                  <Clapperboard className="h-3.5 w-3.5 text-[#f5820d]" />
                )}
                Create Dubbed Clip
              </button>
            </div>
            {dubError && (
              <div className="rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-700">
                {dubError}
              </div>
            )}
            {dubInfo && (
              <div className="space-y-1.5 rounded-xl bg-[#f6f5f1] p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#141845]">
                    Status: <span className="uppercase">{dubInfo.status}</span>
                  </span>
                  <button
                    type="button"
                    disabled={dubBusy}
                    onClick={handlePollDub}
                    className="rounded-lg bg-white px-2.5 py-1 text-[10px] font-extrabold text-[#141845] ring-1 ring-slate-200"
                  >
                    Refresh Status
                  </button>
                </div>
                <div className="font-mono text-[10px] text-slate-500">
                  job: {dubInfo.jobId}
                </div>
                {dubInfo.exports
                  .filter((e) => e.download_url)
                  .map((e) => (
                    <a
                      key={e.export_type}
                      href={e.download_url!}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-[11px] font-bold text-white"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download {e.export_type.toUpperCase()} ({e.target_language})
                    </a>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* Recent attempts */}
        {attempts.length > 0 && (
          <div className="card-elevated space-y-2 rounded-2xl p-4">
            <div className="text-xs font-black uppercase tracking-wide text-slate-500">
              Recent Practice History ({attempts.length})
            </div>
            <div className="space-y-1.5">
              {attempts.slice(0, 6).map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between rounded-xl bg-[#f6f5f1] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-bold text-slate-800">
                      {a.user_name} · {a.record_code}
                    </div>
                    <div className="truncate text-[10px] text-slate-500">
                      “{a.worker_answer}”
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 font-black text-[#141845] ring-1 ring-slate-200">
                    {a.score}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
