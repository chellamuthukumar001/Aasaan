"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  CloudOff,
  Loader2,
  RefreshCw,
  Send,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { BetaFeedbackBar } from "@/components/BetaFeedbackBar";
import { ConsentGate } from "@/components/ConsentGate";
import {
  ExpertQuestionsStep,
  type ExpertAnswers,
} from "@/components/ExpertQuestionsStep";
import {
  RepairExtractForm,
  type DraftRepairFields,
} from "@/components/RepairExtractForm";
import { SafetyBanner } from "@/components/SafetyBanner";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import { VoiceRecorder, type RecordedClip } from "@/components/VoiceRecorder";
import {
  getLangConfig,
  isValidLang,
  LANGUAGE_LIST,
  type LangCode,
} from "@/lib/languages";
import { clearClipOffline, enqueueOfflineNote } from "@/lib/offline-queue";
import type { Machine, RepairRecord } from "@/lib/types";

type Step = "consent" | "capture" | "typed" | "questions" | "review" | "saved";

function RecordPageInner() {
  const params = useSearchParams();
  const resolveFaultId = params.get("fault");
  const preselectedMachineId = params.get("m") || "";

  const { user, lang, setLang, loading } = useSessionLang();
  const cfg = getLangConfig(lang);

  const [machines, setMachines] = useState<Machine[]>([]);
  const [machineId, setMachineId] = useState(preselectedMachineId);
  const [speakLangOverride, setSpeakLangOverride] = useState<LangCode | null>(null);
  const speakLang: LangCode = speakLangOverride ?? lang;
  const [step, setStep] = useState<Step>("consent");
  const [consentGiven, setConsentGiven] = useState(false);

  const [clip, setClip] = useState<RecordedClip | null>(null);
  const [typedTranscript, setTypedTranscript] = useState("");
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [extractWarning, setExtractWarning] = useState<string | null>(null);
  const [extractMeta, setExtractMeta] = useState<{
    requestId: string | null;
    model: string | null;
  }>({ requestId: null, model: null });
  const [draft, setDraft] = useState<DraftRepairFields | null>(null);
  const [savedRepair, setSavedRepair] = useState<RepairRecord | null>(null);
  const [savedOfflineNotice, setSavedOfflineNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    fetch("/api/machines")
      .then((r) => r.json())
      .then((d: { machines?: Machine[] }) => {
        const list = d.machines || [];
        setMachines(list);
        if (!machineId && list.length > 0) {
          setMachineId(
            preselectedMachineId &&
              list.some((m) => m.id === preselectedMachineId)
              ? preselectedMachineId
              : list[0].id
          );
        }
      })
      .catch(() => {});
  }, [user, machineId, preselectedMachineId]);

  const runExtraction = async (paramsObj: {
    transcript: string;
    language: LangCode;
    audioPath: string | null;
    audioMime: string | null;
  }) => {
    setExtractWarning(null);
    const res = await fetch("/api/repairs/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        transcript: paramsObj.transcript,
        language: paramsObj.language,
        selected_machine_id: machineId || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      // Offer manual entry cleanly even if Sarvam chat errored
      setExtractWarning(
        data.error ||
          "Could not auto-extract fields right now. Please complete manually."
      );
      setDraft({
        machine_id: machineId,
        symptom: "",
        cause: "",
        fix: "",
        partsText: "",
        downtime_minutes: "",
        language: paramsObj.language,
        transcript: paramsObj.transcript,
        audio_path: paramsObj.audioPath,
        audio_mime: paramsObj.audioMime,
      });
      setStep("review");
      return;
    }

    if (data.warning) setExtractWarning(data.warning);
    setExtractMeta({
      requestId: data.request_id || null,
      model: data.model || null,
    });
    const ext = data.extraction;
    setDraft({
      machine_id: data.suggested_machine_id || machineId || "",
      symptom: ext?.symptom || "",
      cause: ext?.cause || "",
      fix: ext?.fix || "",
      partsText: Array.isArray(ext?.parts) ? ext.parts.join(", ") : "",
      downtime_minutes:
        typeof ext?.downtime_minutes === "number"
          ? String(ext.downtime_minutes)
          : "",
      language: isValidLang(ext?.language) ? ext.language : paramsObj.language,
      transcript: ext?.transcript || paramsObj.transcript,
      audio_path: paramsObj.audioPath,
      audio_mime: paramsObj.audioMime,
      noticed_first: "",
      ruled_out: "",
      beginner_pitfall: "",
    });
    setStep("questions");
  };

  const handleProcessAudio = async () => {
    if (!clip) return;
    setErrorMsg(null);
    setProcessing(true);
    try {
      const form = new FormData();
      const ext = clip.mimeType.includes("mp4")
        ? "m4a"
        : clip.mimeType.includes("ogg")
          ? "ogg"
          : "webm";
      form.append("file", clip.blob, `repair.${ext}`);
      form.append("language", speakLang);
      form.append("purpose", "record");
      form.append("consent", String(consentGiven));

      const res = await fetch("/api/repairs/transcribe", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data.error ||
            "Could not transcribe audio. Your clip is saved — retry or type manually."
        );
        setProcessing(false);
        return;
      }

      const detectedLang = isValidLang(data.language_code)
        ? data.language_code
        : speakLang;
      await runExtraction({
        transcript: data.transcript,
        language: detectedLang,
        audioPath: data.audio_path || null,
        audioMime: data.audio_mime || clip.mimeType,
      });
    } catch {
      setErrorMsg(
        "Slow network or connection lost. Your recording is safely saved on this device — tap Retry when ready."
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleProcessTyped = async () => {
    if (typedTranscript.trim().length < 4) {
      setErrorMsg("Please type a brief repair note.");
      return;
    }
    setErrorMsg(null);
    setProcessing(true);
    try {
      await runExtraction({
        transcript: typedTranscript.trim(),
        language: speakLang,
        audioPath: null,
        audioMime: null,
      });
    } catch {
      setErrorMsg("Network error. Opening manual entry.");
      setDraft({
        machine_id: machineId,
        symptom: "",
        cause: "",
        fix: "",
        partsText: "",
        downtime_minutes: "",
        language: speakLang,
        transcript: typedTranscript.trim(),
        audio_path: null,
        audio_mime: null,
      });
      setStep("review");
    } finally {
      setProcessing(false);
    }
  };

  const handleSave = async (fields: DraftRepairFields) => {
    setSaving(true);
    setErrorMsg(null);
    try {
      const parts = fields.partsText
        .split(",")
        .map((p) => p.trim())
        .filter(Boolean);
      const dt = fields.downtime_minutes.trim();
      const downtimeNum = dt === "" ? null : Math.max(0, parseInt(dt, 10));

      const res = await fetch("/api/repairs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          machine_id: fields.machine_id,
          symptom: fields.symptom.trim() || null,
          cause: fields.cause.trim() || null,
          fix: fields.fix.trim() || null,
          parts,
          downtime_minutes: Number.isFinite(downtimeNum) ? downtimeNum : null,
          language: fields.language,
          transcript: fields.transcript.trim(),
          audio_path: fields.audio_path,
          audio_mime: fields.audio_mime,
          consent_given: true,
          resolve_fault_id: resolveFaultId || null,
          noticed_first: fields.noticed_first?.trim() || null,
          ruled_out: fields.ruled_out?.trim() || null,
          beginner_pitfall: fields.beginner_pitfall?.trim() || null,
          sound_audio_path: fields.sound_audio_path || null,
          sound_audio_mime: fields.sound_audio_mime || null,
          media_items: fields.media_items || [],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to save repair.");
        setSaving(false);
        return;
      }

      await clearClipOffline("record-draft");
      setClip(null);
      setSavedRepair(data.repair);
      setStep("saved");
    } catch {
      setErrorMsg("Network error while saving. Please retry.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOffline = async () => {
    if (!clip || !machineId) return;
    const machine = machines.find((m) => m.id === machineId);
    await enqueueOfflineNote({
      blob: clip.blob,
      mimeType: clip.mimeType,
      durationSec: clip.durationSec,
      machineId,
      machineName: machine?.name || "Machine",
      language: speakLang,
      consentGiven: true,
    });
    await clearClipOffline("record-draft");
    setClip(null);
    setErrorMsg(null);
    setSavedOfflineNotice(
      "Voice note saved offline on this device! Process it anytime from Offline Queue."
    );
  };

  if (loading || !user) {
    return <VideoLoader label="Opening recorder…" />;
  }

  if (user.role === "worker") {
    return (
      <AppShell
        user={user}
        lang={lang}
        onLangChange={setLang}
        title={cfg.ui.recordFix}
        backHref="/"
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-semibold text-amber-950">
            Only Technicians and Workshop Owners can record new repairs. Use Ask
            Aasaan to look up approved fixes.
          </div>
          <Link
            href="/ask"
            className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-emerald-700 font-bold text-white"
          >
            Go to Ask Aasaan
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      user={user}
      lang={lang}
      onLangChange={setLang}
      title={cfg.ui.recordFix}
      backHref="/"
    >
      <div className="space-y-4">
        <SafetyBanner lang={lang} />

        {resolveFaultId && (
          <div className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs font-bold text-[#1e3a5f]">
            Saving this repair will automatically mark the linked Open Fault as
            resolved.
          </div>
        )}

        {step === "consent" && (
          <ConsentGate
            lang={lang}
            onAccept={() => {
              setConsentGiven(true);
              setStep("capture");
            }}
            onTypeInstead={() => {
              setConsentGiven(true);
              setStep("typed");
            }}
          />
        )}

        {(step === "capture" || step === "typed") && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Machine
                </label>
                <select
                  value={machineId}
                  onChange={(e) => setMachineId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-2.5 text-sm font-semibold text-slate-900"
                >
                  {machines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Spoken Language
                </label>
                <select
                  value={speakLang}
                  onChange={(e) => setSpeakLangOverride(e.target.value as LangCode)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-2.5 text-sm font-semibold text-slate-900"
                >
                  {LANGUAGE_LIST.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeLabel} ({l.label})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {step === "capture" ? (
              <>
                <VoiceRecorder
                  lang={lang}
                  draftKey="record-draft"
                  externalClip={clip}
                  busy={processing}
                  onClipReady={(c) => {
                    setClip(c);
                    setErrorMsg(null);
                  }}
                  onClear={() => setClip(null)}
                  onTypeInstead={() => setStep("typed")}
                />

                {savedOfflineNotice && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-950">
                    <span>{savedOfflineNotice}</span>
                    <Link href="/offline" className="shrink-0 underline">
                      Open Queue
                    </Link>
                  </div>
                )}

                {clip && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      disabled={processing}
                      onClick={handleProcessAudio}
                      className="col-span-2 flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#141845] px-4 text-base font-black text-white shadow-md hover:bg-[#0e1138] disabled:opacity-60"
                    >
                      {processing ? (
                        <>
                          <Loader2 className="h-5 w-5 animate-spin text-[#f5820d]" />
                          Transcribing & Extracting…
                        </>
                      ) : errorMsg ? (
                        <>
                          <RefreshCw className="h-5 w-5 text-[#f5820d]" />
                          {cfg.ui.retryUpload}
                        </>
                      ) : (
                        <>
                          <Send className="h-5 w-5 text-[#f5820d]" />
                          Extract Repair Details
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={processing}
                      onClick={handleSaveOffline}
                      className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 text-xs font-extrabold text-amber-950"
                    >
                      <CloudOff className="h-4 w-4 text-[#f5820d]" />
                      Save Offline
                    </button>
                    <button
                      type="button"
                      disabled={processing}
                      onClick={() => setStep("typed")}
                      className="min-h-[46px] rounded-xl border border-slate-300 bg-white px-4 text-xs font-extrabold text-slate-700"
                    >
                      Type Instead
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <label className="block text-sm font-bold text-slate-800">
                  Type what went wrong & how you fixed it
                </label>
                <textarea
                  rows={4}
                  value={typedTranscript}
                  onChange={(e) => setTypedTranscript(e.target.value)}
                  placeholder="Example: CNC Spindle 1 overheat & loud noise. Coolant filter blocked. Replaced 6205 bearing, cleaned filter. 45 min downtime."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 focus:border-[#1e3a5f] focus:outline-none"
                />
                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep("capture")}
                    className="min-h-[48px] flex-1 rounded-xl border border-slate-300 text-sm font-bold text-slate-700"
                  >
                    Use Mic
                  </button>
                  <button
                    type="button"
                    disabled={processing}
                    onClick={handleProcessTyped}
                    className="flex min-h-[48px] flex-[2] items-center justify-center gap-2 rounded-xl bg-[#1e3a5f] text-sm font-extrabold text-white disabled:opacity-60"
                  >
                    {processing && <Loader2 className="h-4 w-4 animate-spin" />}
                    Extract Details
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {step === "questions" && draft && (
          <ExpertQuestionsStep
            lang={speakLang}
            initial={{
              noticed_first: draft.noticed_first,
              ruled_out: draft.ruled_out,
              beginner_pitfall: draft.beginner_pitfall,
            }}
            onBack={() => setStep("capture")}
            onComplete={(answers: ExpertAnswers) => {
              setDraft((prev) =>
                prev
                  ? {
                      ...prev,
                      noticed_first: answers.noticed_first,
                      ruled_out: answers.ruled_out,
                      beginner_pitfall: answers.beginner_pitfall,
                    }
                  : prev
              );
              setStep("review");
            }}
          />
        )}

        {step === "review" && draft && (
          <div className="space-y-3">
            {errorMsg && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
                {errorMsg}
              </div>
            )}
            <RepairExtractForm
              lang={lang}
              machines={machines}
              initial={draft}
              warning={extractWarning}
              saving={saving}
              onSave={handleSave}
              onCancel={() => setStep("capture")}
            />
            <BetaFeedbackBar
              enabled={Boolean(user.isBetaTester)}
              capability="extract"
              model={extractMeta.model}
              requestId={extractMeta.requestId}
              label="Beta test: rate Dictate + Sarvam-105B extraction"
            />
          </div>
        )}

        {step === "saved" && savedRepair && (
          <div className="space-y-4 rounded-3xl border border-emerald-200 bg-white p-6 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                Saved · {savedRepair.record_code}
              </div>
              <h2 className="mt-1 text-xl font-black text-slate-900">
                {savedRepair.status === "approved"
                  ? "Repair is live & searchable!"
                  : "Submitted for Owner Approval"}
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                {savedRepair.status === "approved"
                  ? "Workers can now ask in Hindi, Tamil, or English and hear this fix."
                  : "The workshop owner will verify and approve it before workers can see it."}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSavedRepair(null);
                  setDraft(null);
                  setTypedTranscript("");
                  setStep("capture");
                }}
                className="min-h-[48px] rounded-xl border border-slate-300 text-sm font-bold text-slate-700"
              >
                Record Another
              </button>
              <Link
                href="/"
                className="flex min-h-[48px] items-center justify-center rounded-xl bg-[#1e3a5f] text-sm font-bold text-white"
              >
                Home
              </Link>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function RecordPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-transparent">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-300 border-t-[#1e3a5f]" />
        </div>
      }
    >
      <RecordPageInner />
    </Suspense>
  );
}
