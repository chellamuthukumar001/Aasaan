"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  PhoneCall,
  QrCode,
  RefreshCw,
  Search,
  Send,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConsentGate } from "@/components/ConsentGate";
import { QrScannerModal } from "@/components/QrScannerModal";
import {
  RepairAnswerCard,
  type AskMatchCardData,
} from "@/components/RepairAnswerCard";
import { SafetyBanner } from "@/components/SafetyBanner";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import { VoiceRecorder, type RecordedClip } from "@/components/VoiceRecorder";
import { getLangConfig, isValidLang, type LangCode } from "@/lib/languages";
import { clearClipOffline } from "@/lib/offline-queue";
import type { Machine } from "@/lib/types";

interface AskApiResponse {
  safety: string;
  safety_localized: string;
  found: boolean;
  message: string | null;
  message_localized: string | null;
  urgency?: "low" | "moderate" | "high" | "critical";
  urgency_score?: number;
  prism_threshold?: number;
  machine: Machine;
  matches: AskMatchCardData[];
}

function AskPageInner() {
  const params = useSearchParams();
  const qrParam = params.get("m") || "";

  const { user, lang, setLang, loading } = useSessionLang();
  const cfg = getLangConfig(lang);

  const [machines, setMachines] = useState<Machine[]>([]);
  const [machineId, setMachineId] = useState("");
  const [qrWarning, setQrWarning] = useState<string | null>(null);

  const [consentGiven, setConsentGiven] = useState(false);
  const [mode, setMode] = useState<"voice" | "typed">("voice");
  const [clip, setClip] = useState<RecordedClip | null>(null);
  const [queryText, setQueryText] = useState("");

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AskApiResponse | null>(null);
  const [escalating, setEscalating] = useState(false);
  const [escalated, setEscalated] = useState(false);
  const [callPhone, setCallPhone] = useState("");
  const [callConsent, setCallConsent] = useState(false);
  const [calling, setCalling] = useState(false);
  const [callStatus, setCallStatus] = useState<string | null>(null);
  const [showCallForm, setShowCallForm] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    fetch("/api/machines")
      .then((r) => r.json())
      .then((d: { machines?: Machine[] }) => {
        const list = d.machines || [];
        setMachines(list);
        if (qrParam) {
          const hit = list.find(
            (m) => m.qr_id.toUpperCase() === qrParam.toUpperCase()
          );
          if (hit) {
            setMachineId(hit.id);
            setQrWarning(null);
          } else {
            setQrWarning(
              `QR code "${qrParam}" was not found in your workshop (${user.workshopCode}).`
            );
            if (list[0]) setMachineId(list[0].id);
          }
        } else if (list[0]) {
          setMachineId((cur) => cur || list[0].id);
        }
      })
      .catch(() => {});
  }, [user, qrParam]);

  const runMatch = async (q: string, qLang: LangCode) => {
    setResult(null);
    setEscalated(false);
    const res = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        machine_id: machineId,
        query: q,
        language: qLang,
        reply_language: lang,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Could not search repairs right now.");
      return;
    }
    setResult(data as AskApiResponse);
  };

  const handleVoiceAsk = async () => {
    if (!clip || !machineId) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const form = new FormData();
      const ext = clip.mimeType.includes("mp4") ? "m4a" : "webm";
      form.append("file", clip.blob, `ask.${ext}`);
      form.append("language", lang);
      form.append("purpose", "ask");
      form.append("consent", "true");

      const sttRes = await fetch("/api/repairs/transcribe", {
        method: "POST",
        body: form,
      });
      const sttData = await sttRes.json();
      if (!sttRes.ok) {
        setErrorMsg(
          sttData.error ||
            "Could not hear clear speech. Your recording is saved — retry or type instead."
        );
        setBusy(false);
        return;
      }

      const detected = isValidLang(sttData.language_code)
        ? sttData.language_code
        : lang;
      setQueryText(sttData.transcript);
      await runMatch(sttData.transcript, detected);
      await clearClipOffline("ask-draft");
    } catch {
      setErrorMsg(
        "Slow network or connection lost. Your recording is saved — tap Retry."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleTypedAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (queryText.trim().length < 2) {
      setErrorMsg("Describe the fault first.");
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    try {
      await runMatch(queryText.trim(), lang);
    } catch {
      setErrorMsg("Network error. Please retry.");
    } finally {
      setBusy(false);
    }
  };

  const handleEscalateFault = async () => {
    if (!machineId || !queryText.trim()) return;
    setEscalating(true);
    try {
      const res = await fetch("/api/faults", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          machine_id: machineId,
          language: lang,
          query_text: queryText.trim(),
        }),
      });
      if (res.ok) setEscalated(true);
    } finally {
      setEscalating(false);
    }
  };

  const handleVoiceAgentCall = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!machineId || !queryText.trim()) return;
    setCalling(true);
    setCallStatus(null);
    try {
      const res = await fetch("/api/voice-agent/call", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          machine_id: machineId,
          fault_query: queryText.trim(),
          recipient_phone: callPhone.trim(),
          consent_confirmed: callConsent,
          language: lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCallStatus(data.error || "Could not place Voice Agent call.");
      } else {
        setCallStatus(
          `Call initiated (attempt ${data.attempt_id}). The answer will be saved as Pending for owner approval.`
        );
      }
    } catch {
      setCallStatus("Network error while contacting Voice Agents API.");
    } finally {
      setCalling(false);
    }
  };

  if (loading || !user) {
    return <VideoLoader label="Opening Ask Aasaan…" />;
  }

  return (
    <AppShell
      user={user}
      lang={lang}
      onLangChange={setLang}
      title={cfg.ui.askAasaan}
      backHref="/"
    >
      <div className="space-y-4">
        {qrWarning && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-800">
            {qrWarning}
          </div>
        )}

        {/* Machine selector */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">
            Machine
          </label>
          <div className="flex gap-2">
            <select
              value={machineId}
              onChange={(e) => {
                setMachineId(e.target.value);
                setResult(null);
              }}
              className="min-h-[48px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-900"
            >
              {machines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.qr_id})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              aria-label="Scan machine QR"
              className="inline-flex min-h-[48px] shrink-0 items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-[#141845]"
            >
              <QrCode className="h-4 w-4 text-[#f5820d]" />
              Scan
            </button>
          </div>
          <QrScannerModal
            open={qrOpen}
            onClose={() => setQrOpen(false)}
            onScan={(code) => {
              const hit = machines.find(
                (m) => m.qr_id.toUpperCase() === code.toUpperCase()
              );
              if (hit) {
                setMachineId(hit.id);
                setQrWarning(null);
              } else {
                setQrWarning(`QR "${code}" not found in your workshop.`);
              }
            }}
          />
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => setMode("voice")}
              className={`flex-1 rounded-xl py-2 text-xs font-bold ${
                mode === "voice"
                  ? "bg-[#1e3a5f] text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              Voice ({cfg.nativeLabel})
            </button>
            <button
              type="button"
              onClick={() => setMode("typed")}
              className={`flex-1 rounded-xl py-2 text-xs font-bold ${
                mode === "typed"
                  ? "bg-[#1e3a5f] text-white"
                  : "bg-slate-100 text-slate-700"
              }`}
            >
              {cfg.ui.typeInstead}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{errorMsg}</span>
          </div>
        )}

        {mode === "voice" ? (
          !consentGiven ? (
            <ConsentGate
              lang={lang}
              onAccept={() => setConsentGiven(true)}
              onTypeInstead={() => setMode("typed")}
            />
          ) : (
            <div className="space-y-3">
              <VoiceRecorder
                lang={lang}
                draftKey="ask-draft"
                externalClip={clip}
                busy={busy}
                onClipReady={(c) => {
                  setClip(c);
                  setErrorMsg(null);
                }}
                onClear={() => setClip(null)}
                onTypeInstead={() => setMode("typed")}
              />
              {clip && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleVoiceAsk}
                  className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-4 text-base font-extrabold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-60"
                >
                  {busy ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      Searching & Translating…
                    </>
                  ) : errorMsg ? (
                    <>
                      <RefreshCw className="h-5 w-5" />
                      {cfg.ui.retryUpload}
                    </>
                  ) : (
                    <>
                      <Search className="h-5 w-5" />
                      Find Approved Fix
                    </>
                  )}
                </button>
              )}
            </div>
          )
        ) : (
          <form
            onSubmit={handleTypedAsk}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <textarea
              rows={3}
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder={
                lang === "hi-IN"
                  ? "उदा: स्पिंडल से बहुत आवाज़ आ रही है और गर्म हो रहा है"
                  : lang === "ta-IN"
                    ? "உதா: ஸ்பிண்டில் அதிக சத்தம் வந்து சூடாகிறது"
                    : "e.g. Spindle is making loud noise and overheating"
              }
              className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-700 text-base font-extrabold text-white disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Send className="h-5 w-5" />
              )}
              Find Approved Fix
            </button>
          </form>
        )}

        {/* Answer Section */}
        {result && (
          <div className="space-y-4 pt-1">
            {/* Mandatory safety banner on EVERY answer */}
            <SafetyBanner
              lang={lang}
              localizedOverride={result.safety_localized}
            />

            {queryText && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-200/70 px-3.5 py-2 text-xs text-slate-700">
                <span>
                  <span className="font-bold">Asked:</span> “{queryText}”
                </span>
                {result.urgency && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                      result.urgency === "critical"
                        ? "bg-red-600 text-white"
                        : result.urgency === "high"
                          ? "bg-orange-500 text-white"
                          : result.urgency === "moderate"
                            ? "bg-amber-200 text-amber-950"
                            : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    Urgency: {result.urgency}
                  </span>
                )}
              </div>
            )}

            {result.found ? (
              <div className="space-y-4">
                {result.matches.map((m, idx) => (
                  <RepairAnswerCard
                    key={m.repair_id}
                    match={m}
                    lang={lang}
                    index={idx}
                    machineId={machineId}
                    queryText={queryText}
                    showBetaFeedback={Boolean(user.isBetaTester)}
                  />
                ))}
              </div>
            ) : (
              <div className="space-y-4 rounded-2xl border-2 border-slate-300 bg-white p-5 text-center shadow-sm">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
                  <PhoneCall className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    {cfg.ui.noFixFound}
                  </h2>
                  {result.message_localized &&
                    result.message_localized !== cfg.ui.noFixFound && (
                      <p className="mt-1 text-sm font-semibold text-slate-600">
                        {result.message_localized}
                      </p>
                    )}
                  <p className="mt-2 text-xs text-slate-500">
                    Aasaan never guesses repair steps. Only owner-approved fixes
                    for this exact machine are shown.
                  </p>
                </div>

                {escalated ? (
                  <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" />
                    {cfg.ui.escalatedDone}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={escalating}
                    onClick={handleEscalateFault}
                    className="min-h-[48px] w-full rounded-xl bg-amber-600 px-4 text-sm font-extrabold text-white hover:bg-amber-700 disabled:opacity-60"
                  >
                    {escalating ? "Sending…" : cfg.ui.escalateFault}
                  </button>
                )}

                {/* Step 9: Voice Agents — consented senior technician callback */}
                <div className="border-t border-slate-100 pt-3 text-left">
                  <button
                    type="button"
                    onClick={() => setShowCallForm((s) => !s)}
                    className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[#141845]/20 bg-[#f6f5f1] px-3 text-xs font-extrabold text-[#141845]"
                  >
                    <PhoneCall className="h-4 w-4 text-[#f5820d]" />
                    Call Senior Technician (Sarvam Voice Agent)
                  </button>

                  {showCallForm && (
                    <form
                      onSubmit={handleVoiceAgentCall}
                      className="mt-2.5 space-y-2 rounded-xl bg-slate-50 p-3 text-xs"
                    >
                      <input
                        type="tel"
                        required
                        placeholder="+919876543210 (consented tech)"
                        value={callPhone}
                        onChange={(e) => setCallPhone(e.target.value)}
                        className="min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                      />
                      <label className="flex items-start gap-2 text-[11px] text-slate-600">
                        <input
                          type="checkbox"
                          required
                          checked={callConsent}
                          onChange={(e) => setCallConsent(e.target.checked)}
                          className="mt-0.5"
                        />
                        This senior technician has explicitly consented to
                        receive automated Sarvam Voice Agent calls.
                      </label>
                      <button
                        type="submit"
                        disabled={calling}
                        className="min-h-[40px] w-full rounded-lg bg-[#141845] font-extrabold text-white disabled:opacity-60"
                      >
                        {calling ? "Calling…" : "Place Consented Call"}
                      </button>
                      {callStatus && (
                        <p className="rounded-lg bg-amber-50 p-2 text-[11px] font-semibold text-amber-900">
                          {callStatus}
                        </p>
                      )}
                    </form>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function AskPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-transparent">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-300 border-t-[#1e3a5f]" />
        </div>
      }
    >
      <AskPageInner />
    </Suspense>
  );
}
