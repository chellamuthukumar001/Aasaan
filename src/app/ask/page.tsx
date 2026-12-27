"use client";

import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  PhoneCall,
  RefreshCw,
  Search,
  Send,
  WifiOff,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConsentGate } from "@/components/ConsentGate";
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

function AskPageInner() {
  const params = useSearchParams();
  const qrParam = params.get("m") || "";

  const { user, lang, setLang, loading } = useSessionLang();
  const cfg = getLangConfig(lang);
  const online = useSyncExternalStore(
    subscribeNet,
    getNetSnapshot,
    getServerNetSnapshot
  );

  const [machines, setMachines] = useState<Machine[]>([]);
  const [machineId, setMachineId] = useState("");
  const [qrWarning, setQrWarning] = useState<string | null>(null);

  const [consentGiven, setConsentGiven] = useState(false);
  const [mode, setMode] = useState<"voice" | "typed">("voice");
  const [clip, setClip] = useState<RecordedClip | null>(null);
  const [queryText, setQueryText] = useState("");

  const [busy, setBusy] = useState(false);
  const [busyStage, setBusyStage] = useState<string>("Processing…");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<AskApiResponse | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const [escalating, setEscalating] = useState(false);
  const [escalated, setEscalated] = useState(false);
  const [callPhone, setCallPhone] = useState("");
  const [callConsent, setCallConsent] = useState(false);
  const [calling, setCalling] = useState(false);
  const [callStatus, setCallStatus] = useState<string | null>(null);
  const [showCallForm, setShowCallForm] = useState(false);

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
    setActiveIndex(0);
    setEscalated(false);
    setBusyStage("Finding approved fix & translating…");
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
    if (!online) {
      setErrorMsg(
        "You are offline. Your recording is saved on this phone — reconnect and tap Retry."
      );
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    setBusyStage("Transcribing your voice…");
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
        "Connection issue. Your recording is saved — tap Retry or type instead."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleTypedAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (queryText.trim().length < 2) {
      setErrorMsg("Describe the problem first.");
      return;
    }
    if (!online) {
      setErrorMsg("You are offline. Connect to the internet to search fixes.");
      return;
    }
    setErrorMsg(null);
    setBusy(true);
    setBusyStage("Searching approved fixes…");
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
    return <VideoLoader label="Opening Machine Problem…" />;
  }

  const totalMatches = result?.matches.length || 0;
  const currentMatch =
    result?.found && totalMatches > 0
      ? result.matches[Math.min(activeIndex, totalMatches - 1)]
      : null;

  return (
    <AppShell
      user={user}
      lang={lang}
      onLangChange={setLang}
      title="Machine problem"
      backHref="/"
    >
      <div className="space-y-4">
        {!online && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-sm font-bold text-amber-950">
            <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-800" />
            <span>
              You are offline. You can record your voice problem now; search
              when you reconnect.
            </span>
          </div>
        )}

        {qrWarning && (
          <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-bold text-red-900">
            {qrWarning}
          </div>
        )}

        {/* Machine selector + Voice / Type toggle */}
        <section className="space-y-3 rounded-2xl border border-[#E2E5EF] bg-white p-4">
          <div>
            <label
              htmlFor="ask-machine"
              className="mb-1 block text-xs font-bold uppercase tracking-wide text-[#4B526D]"
            >
              Machine
            </label>
            <select
              id="ask-machine"
              value={machineId}
              onChange={(e) => {
                setMachineId(e.target.value);
                setResult(null);
                setActiveIndex(0);
              }}
              className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-base font-bold text-[#11132B]"
            >
              {machines.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.qr_id})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode("voice")}
              className={`min-h-[48px] rounded-xl text-sm font-bold ${
                mode === "voice"
                  ? "bg-[#1B1C4B] text-white"
                  : "border border-[#E2E5EF] bg-[#F8F8FB] text-[#4B526D]"
              }`}
            >
              Voice ({cfg.nativeLabel})
            </button>
            <button
              type="button"
              onClick={() => setMode("typed")}
              className={`min-h-[48px] rounded-xl text-sm font-bold ${
                mode === "typed"
                  ? "bg-[#1B1C4B] text-white"
                  : "border border-[#E2E5EF] bg-[#F8F8FB] text-[#4B526D]"
              }`}
            >
              {cfg.ui.typeInstead}
            </button>
          </div>
        </section>

        {/* Clear Error State */}
        {errorMsg && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-red-300 bg-red-50 p-3.5 text-sm font-semibold text-red-900"
          >
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Clear Processing State */}
        {busy && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-2xl border border-[#1B1C4B]/20 bg-white p-4 text-sm font-bold text-[#1B1C4B]"
          >
            <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[#F28C28]" />
            <span>{busyStage}</span>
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
                  className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F28C28] px-4 text-base font-extrabold text-[#1B1C4B] disabled:opacity-60"
                >
                  {busy ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      {busyStage}
                    </>
                  ) : errorMsg ? (
                    <>
                      <RefreshCw className="h-5 w-5" />
                      {cfg.ui.retryUpload}
                    </>
                  ) : (
                    <>
                      <Search className="h-5 w-5" />
                      Find approved fix
                    </>
                  )}
                </button>
              )}
            </div>
          )
        ) : (
          <form
            onSubmit={handleTypedAsk}
            className="space-y-3 rounded-2xl border border-[#E2E5EF] bg-white p-4"
          >
            <label
              htmlFor="ask-typed"
              className="block text-sm font-bold text-[#1B1C4B]"
            >
              Describe the problem
            </label>
            <textarea
              id="ask-typed"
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
              className="w-full rounded-xl border border-slate-300 p-3 text-base text-[#11132B] focus:border-[#1B1C4B] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F28C28] text-base font-extrabold text-[#1B1C4B] disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Send className="h-5 w-5" />
              )}
              Find approved fix
            </button>
          </form>
        )}

        {/* Answer Section — ONE RESULT AT A TIME */}
        {result && (
          <div className="space-y-4 pt-1">
            <SafetyBanner
              lang={lang}
              localizedOverride={result.safety_localized}
            />

            {queryText && (
              <div className="rounded-xl border border-[#E2E5EF] bg-white px-4 py-2.5 text-sm text-[#4B526D]">
                <b className="text-[#1B1C4B]">Asked:</b> “{queryText}”
              </div>
            )}

            {currentMatch ? (
              <div className="space-y-3">
                {totalMatches > 1 && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E5EF] bg-white p-2">
                    <button
                      type="button"
                      disabled={activeIndex === 0}
                      onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                      className="flex min-h-[48px] items-center gap-1 rounded-lg px-3 text-sm font-bold text-[#1B1C4B] disabled:opacity-35"
                    >
                      <ChevronLeft className="h-5 w-5" />
                      Prev
                    </button>
                    <span className="text-sm font-extrabold text-[#1B1C4B]">
                      Result {activeIndex + 1} of {totalMatches}
                    </span>
                    <button
                      type="button"
                      disabled={activeIndex >= totalMatches - 1}
                      onClick={() =>
                        setActiveIndex((i) => Math.min(totalMatches - 1, i + 1))
                      }
                      className="flex min-h-[48px] items-center gap-1 rounded-lg px-3 text-sm font-bold text-[#1B1C4B] disabled:opacity-35"
                    >
                      Next
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </div>
                )}

                <RepairAnswerCard
                  key={currentMatch.repair_id}
                  match={currentMatch}
                  lang={lang}
                  index={activeIndex}
                  machineId={machineId}
                  machineName={result.machine?.name}
                  queryText={queryText}
                  showBetaFeedback={Boolean(user.isBetaTester)}
                />
              </div>
            ) : (
              <div className="space-y-4 rounded-2xl border-2 border-[#1B1C4B]/20 bg-white p-5 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFF4E8] text-[#F28C28]">
                  <PhoneCall className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-xl font-extrabold text-[#1B1C4B]">
                    {cfg.ui.noFixFound}
                  </h2>
                  {result.message_localized &&
                    result.message_localized !== cfg.ui.noFixFound && (
                      <p className="mt-1 text-base font-semibold text-[#4B526D]">
                        {result.message_localized}
                      </p>
                    )}
                  <p className="mt-2 text-sm text-[#4B526D]">
                    Aasaan never guesses repair steps. Only owner-approved fixes
                    for this exact machine are shown.
                  </p>
                </div>

                {escalated ? (
                  <div className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-50 px-4 text-sm font-bold text-emerald-900">
                    <CheckCircle2 className="h-5 w-5" />
                    {cfg.ui.escalatedDone}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={escalating}
                    onClick={handleEscalateFault}
                    className="min-h-[52px] w-full rounded-xl bg-[#F28C28] px-4 text-base font-extrabold text-[#1B1C4B] disabled:opacity-60"
                  >
                    {escalating ? "Sending…" : cfg.ui.escalateFault}
                  </button>
                )}

                <div className="border-t border-[#E2E5EF] pt-3 text-left">
                  <button
                    type="button"
                    onClick={() => setShowCallForm((s) => !s)}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#1B1C4B]/20 bg-[#F8F8FB] px-3 text-sm font-bold text-[#1B1C4B]"
                  >
                    <PhoneCall className="h-4 w-4 text-[#F28C28]" />
                    Call Senior Technician
                  </button>

                  {showCallForm && (
                    <form
                      onSubmit={handleVoiceAgentCall}
                      className="mt-2.5 space-y-2.5 rounded-xl bg-[#F8F8FB] p-3 text-sm"
                    >
                      <input
                        type="tel"
                        required
                        placeholder="+919876543210 (consented tech)"
                        value={callPhone}
                        onChange={(e) => setCallPhone(e.target.value)}
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      />
                      <label className="flex items-start gap-2 text-xs text-[#4B526D]">
                        <input
                          type="checkbox"
                          required
                          checked={callConsent}
                          onChange={(e) => setCallConsent(e.target.checked)}
                          className="mt-0.5 h-4 w-4"
                        />
                        This senior technician has explicitly consented to
                        receive automated Sarvam Voice Agent calls.
                      </label>
                      <button
                        type="submit"
                        disabled={calling}
                        className="min-h-[48px] w-full rounded-xl bg-[#1B1C4B] font-extrabold text-white disabled:opacity-60"
                      >
                        {calling ? "Calling…" : "Place Consented Call"}
                      </button>
                      {callStatus && (
                        <p className="rounded-lg bg-amber-50 p-2 text-xs font-semibold text-amber-950">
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
    <Suspense fallback={<VideoLoader label="Loading…" />}>
      <AskPageInner />
    </Suspense>
  );
}
