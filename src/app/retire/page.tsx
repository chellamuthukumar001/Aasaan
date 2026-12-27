"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Loader2,
  SkipForward,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConsentGate } from "@/components/ConsentGate";
import {
  ExpertQuestionsStep,
  type ExpertAnswers,
} from "@/components/ExpertQuestionsStep";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import { VoiceRecorder, type RecordedClip } from "@/components/VoiceRecorder";
import type { Machine, RepairRecord } from "@/lib/types";

type Phase = "consent" | "record" | "questions" | "done";

export default function RetirementModePage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const [machines, setMachines] = useState<Machine[]>([]);
  const [mIdx, setMIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>("consent");

  const [clip, setClip] = useState<RecordedClip | null>(null);
  const [typedNote, setTypedNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [draft, setDraft] = useState<{
    symptom: string;
    cause: string;
    fix: string;
    parts: string[];
    downtime_minutes: number | null;
    transcript: string;
    audio_path: string | null;
    audio_mime: string | null;
  } | null>(null);

  const [savedDrafts, setSavedDrafts] = useState<RepairRecord[]>([]);

  useEffect(() => {
    if (!user) return;
    fetch("/api/machines")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { machines?: Machine[] } | null) => {
        if (d?.machines) setMachines(d.machines);
      })
      .catch(() => {});
  }, [user]);

  const currentMachine = machines[mIdx] || null;

  const extractDraft = async (params: {
    transcript: string;
    audioPath: string | null;
    audioMime: string | null;
  }) => {
    const extRes = await fetch("/api/repairs/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        transcript: params.transcript,
        language: lang,
        selected_machine_id: currentMachine?.id || null,
      }),
    });
    const extData = await extRes.json();
    const ext = extData?.extraction;
    setDraft({
      symptom: ext?.symptom || "",
      cause: ext?.cause || "",
      fix: ext?.fix || "",
      parts: Array.isArray(ext?.parts) ? ext.parts : [],
      downtime_minutes:
        typeof ext?.downtime_minutes === "number" ? ext.downtime_minutes : null,
      transcript: ext?.transcript || params.transcript,
      audio_path: params.audioPath,
      audio_mime: params.audioMime,
    });
    setPhase("questions");
  };

  const handleVoiceNext = async () => {
    if (!clip) return;
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      const ext = clip.mimeType.includes("mp4") ? "m4a" : "webm";
      form.append("file", clip.blob, `retire-${mIdx}.${ext}`);
      form.append("language", lang);
      form.append("purpose", "record");
      form.append("consent", "true");
      const sttRes = await fetch("/api/repairs/transcribe", {
        method: "POST",
        body: form,
      });
      const stt = await sttRes.json();
      if (!sttRes.ok) {
        setError(stt.error || "Could not transcribe. Please retry or type.");
        return;
      }
      await extractDraft({
        transcript: stt.transcript,
        audioPath: stt.audio_path || null,
        audioMime: stt.audio_mime || null,
      });
      setClip(null);
    } catch {
      setError("Network error while transcribing. Your clip is saved — retry.");
    } finally {
      setBusy(false);
    }
  };

  const handleTypedNext = async () => {
    if (typedNote.trim().length < 4) {
      setError("Enter a short repair note or skip this machine.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await extractDraft({
        transcript: typedNote.trim(),
        audioPath: null,
        audioMime: null,
      });
    } catch {
      setError("Could not extract details. Please retry.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveDraft = async (answers: ExpertAnswers) => {
    if (!currentMachine || !draft) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/repairs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          machine_id: currentMachine.id,
          symptom: draft.symptom.trim() || null,
          cause: draft.cause.trim() || null,
          fix: draft.fix.trim() || null,
          parts: draft.parts,
          downtime_minutes: draft.downtime_minutes,
          language: lang,
          transcript: draft.transcript,
          audio_path: draft.audio_path,
          audio_mime: draft.audio_mime,
          consent_given: true,
          force_pending: true,
          noticed_first: answers.noticed_first.trim() || null,
          ruled_out: answers.ruled_out.trim() || null,
          beginner_pitfall: answers.beginner_pitfall.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save draft.");
        return;
      }
      setSavedDrafts((prev) => [data.repair as RepairRecord, ...prev]);
      setDraft(null);
      setTypedNote("");
      setClip(null);
      if (mIdx + 1 >= machines.length) {
        setPhase("done");
      } else {
        setMIdx(mIdx + 1);
        setPhase("record");
      }
    } catch {
      setError("Network error while saving draft.");
    } finally {
      setBusy(false);
    }
  };

  const handleSkipMachine = () => {
    setClip(null);
    setTypedNote("");
    setDraft(null);
    setError(null);
    if (mIdx + 1 >= machines.length) {
      setPhase("done");
    } else {
      setMIdx(mIdx + 1);
      setPhase("record");
    }
  };

  if (loading || !user) return <VideoLoader label="Opening interview…" />;

  if (user.role === "worker") {
    return (
      <AppShell
        user={user}
        lang={lang}
        onLangChange={setLang}
        title="Retirement Mode"
        backHref="/"
      >
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-semibold text-amber-950">
          Only Technicians and Owners can run Retirement Mode interviews.
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      user={user}
      lang={lang}
      onLangChange={setLang}
      title="Retirement Mode"
      backHref="/"
    >
      <div className="space-y-4">
        <div className="rounded-2xl bg-[#1B1C4B] p-5 text-white">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F28C28]">
            <ClipboardList className="h-4 w-4" />
            Guided Voice Interview
          </div>
          <h2 className="mt-1 text-lg font-extrabold leading-snug">
            Capture know-how machine by machine
          </h2>
          <p className="mt-1 text-sm text-indigo-100">
            Every entry saves as a <b>Pending</b> draft for owner approval.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">
            {error}
          </div>
        )}

        {phase === "consent" && (
          <ConsentGate
            lang={lang}
            onAccept={() => setPhase("record")}
            onTypeInstead={() => setPhase("record")}
          />
        )}

        {phase === "record" && currentMachine && (
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between text-xs font-bold text-slate-600">
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[#1B1C4B]">
                Machine {mIdx + 1} of {machines.length}
              </span>
              <span>Drafts saved: {savedDrafts.length}</span>
            </div>

            <div>
              <h3 className="text-xl font-extrabold text-[#1B1C4B]">
                {currentMachine.name}
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                What is the most common or tricky repair on this machine, and
                how do you fix it?
              </p>
            </div>

            <VoiceRecorder
              key={currentMachine.id}
              lang={lang}
              draftKey={`retire-${currentMachine.id}`}
              externalClip={clip}
              busy={busy}
              onClipReady={(c) => {
                setClip(c);
                setError(null);
              }}
              onClear={() => setClip(null)}
            />

            {clip && (
              <button
                type="button"
                disabled={busy}
                onClick={handleVoiceNext}
                className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B1C4B] text-sm font-bold text-white disabled:opacity-60"
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {busy ? "Extracting…" : "Next: Expert Questions"}
              </button>
            )}

            <div className="border-t border-slate-100 pt-3">
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">
                Or type a note
              </label>
              <textarea
                rows={3}
                value={typedNote}
                onChange={(e) => setTypedNote(e.target.value)}
                placeholder="Describe symptom, cause, fix, and parts…"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleSkipMachine}
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-700"
                >
                  <SkipForward className="h-4 w-4" />
                  Skip
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleTypedNext}
                  className="inline-flex min-h-[48px] flex-[2] items-center justify-center gap-1.5 rounded-xl bg-[#F28C28] text-sm font-bold text-[#1B1C4B] disabled:opacity-60"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowRight className="h-4 w-4" />
                  )}
                  Extract & Continue
                </button>
              </div>
            </div>
          </div>
        )}

        {phase === "questions" && draft && (
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-800">
              <b className="text-[#1B1C4B]">Captured draft:</b>{" "}
              {draft.symptom || draft.transcript.slice(0, 100)}
            </div>
            <ExpertQuestionsStep
              lang={lang}
              onBack={() => setPhase("record")}
              onComplete={handleSaveDraft}
            />
          </div>
        )}

        {phase === "done" && (
          <div className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <h3 className="text-xl font-extrabold text-[#1B1C4B]">
              Interview complete ({savedDrafts.length} draft
              {savedDrafts.length === 1 ? "" : "s"} saved)
            </h3>
            <p className="text-sm text-slate-600">
              All records were saved as <b>Pending</b> drafts for owner review
              before workers can see them.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Link
                href="/approve"
                className="flex min-h-[48px] flex-1 items-center justify-center rounded-xl bg-[#1B1C4B] text-sm font-bold text-white"
              >
                Open Approval Queue
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMIdx(0);
                  setPhase("record");
                }}
                className="min-h-[48px] flex-1 rounded-xl border border-slate-300 bg-white text-sm font-bold text-slate-700"
              >
                Interview Again
              </button>
            </div>
          </div>
        )}

        {savedDrafts.length > 0 && phase !== "done" && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-2 text-xs font-extrabold uppercase tracking-wide text-slate-500">
              Pending Drafts Created This Session ({savedDrafts.length})
            </div>
            <div className="space-y-1.5 text-sm">
              {savedDrafts.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2"
                >
                  <span className="font-bold text-[#1B1C4B]">
                    {d.record_code} · {d.machine_name}
                  </span>
                  <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">
                    pending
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
