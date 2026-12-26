"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Download,
  FlaskConical,
  Loader2,
  Play,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { TokenFactoryPanel } from "@/components/TokenFactoryPanel";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import { VoiceRecorder, type RecordedClip } from "@/components/VoiceRecorder";
import { LANGUAGE_LIST, type LangCode } from "@/lib/languages";
import type { CapabilitySummary } from "@/lib/telemetry";
import type { BetaFeedbackEntry, SarvamTelemetryEntry } from "@/lib/types";

interface MetricsPayload {
  activeModels: {
    stt: string;
    chat: string;
    translate: string;
    translateFallback: string;
    tts: string;
  };
  sarvamConfigured: boolean;
  totals: {
    calls: number;
    succeeded: number;
    failed: number;
    fallbacks: number;
    feedbackTotal: number;
    positiveCount: number;
    negativeCount: number;
  };
  summary: CapabilitySummary[];
  recentCalls: SarvamTelemetryEntry[];
  recentFeedback: BetaFeedbackEntry[];
}

interface ProbeSide {
  transcript: string;
  latencyMs: number;
  requestId: string | null;
  mode: string;
  keytermsUsed: number;
  languageCode: string | null;
  languageProbability: number | null;
  fallbackUsed: boolean;
}

interface ProbeResult {
  codemixWithKeyterms: ProbeSide;
  plainTranscribe: ProbeSide;
}

export default function BetaLabPage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const [metrics, setMetrics] = useState<MetricsPayload | null>(null);
  const [clip, setClip] = useState<RecordedClip | null>(null);
  const [probeLang, setProbeLang] = useState<LangCode>("ta-IN");
  const [probing, setProbing] = useState(false);
  const [probeErr, setProbeErr] = useState<string | null>(null);
  const [probeResult, setProbeResult] = useState<ProbeResult | null>(null);

  const loadMetrics = () => {
    fetch("/api/beta/metrics")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: MetricsPayload | null) => {
        if (d) setMetrics(d);
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!user || user.role === "worker") return;
    let cancelled = false;
    fetch("/api/beta/metrics")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: MetricsPayload | null) => {
        if (!cancelled && d) setMetrics(d);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  const runProbe = async () => {
    if (!clip) return;
    setProbing(true);
    setProbeErr(null);
    setProbeResult(null);
    try {
      const form = new FormData();
      const ext = clip.mimeType.includes("mp4") ? "m4a" : "webm";
      form.append("file", clip.blob, `probe.${ext}`);
      form.append("language", probeLang);
      const res = await fetch("/api/beta/probe", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setProbeErr(data.error || "Probe failed.");
        return;
      }
      setProbeResult(data as ProbeResult);
      loadMetrics();
    } catch {
      setProbeErr("Network error while running probe.");
    } finally {
      setProbing(false);
    }
  };

  if (loading || !user) {
    return <VideoLoader label="Opening Sarvam Beta Lab…" />;
  }

  if (user.role === "worker") {
    return (
      <AppShell
        user={user}
        lang={lang}
        onLangChange={setLang}
        title="Sarvam Beta Lab"
        backHref="/"
      >
        <div className="space-y-4">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm font-semibold text-amber-950">
            The Beta Lab console is available to Technicians and Workshop
            Owners.
          </div>
          <Link
            href="/"
            className="flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#1e3a5f] text-sm font-bold text-white"
          >
            Back Home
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
      title="Sarvam Beta Lab"
      backHref="/"
    >
      <div className="space-y-4">
        {/* Intro + export buttons */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700">
              <FlaskConical className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-extrabold text-slate-900">
                Beta Testers Telemetry & Feedback
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Tracks latency, fallback rates, exact Sarvam{" "}
                <code className="rounded bg-slate-100 px-1">request_id</code>s,
                and tester ratings. Zero audio or PII is exported.
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <a
              href="/api/beta/export?format=md"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#1e3a5f] px-3 text-xs font-extrabold text-white"
            >
              <Download className="h-4 w-4" />
              Export .md Report
            </a>
            <a
              href="/api/beta/export?format=json"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-extrabold text-slate-800"
            >
              <Download className="h-4 w-4" />
              Export JSON
            </a>
          </div>
        </div>

        {/* Active env-swappable model config */}
        {metrics && (
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                Active Model Config
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                  metrics.sarvamConfigured
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-900"
                }`}
              >
                {metrics.sarvamConfigured ? "KEY CONNECTED" : "KEY NOT SET"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <div className="text-[10px] font-bold text-slate-400">STT</div>
                <div className="font-mono font-bold text-slate-800">
                  {metrics.activeModels.stt}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <div className="text-[10px] font-bold text-slate-400">
                  TOKEN FACTORY CHAT
                </div>
                <div className="font-mono font-bold text-slate-800">
                  {metrics.activeModels.chat}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <div className="text-[10px] font-bold text-slate-400">
                  PRISM / EMBED
                </div>
                <div className="font-mono font-bold text-slate-800">
                  sarvam-prism · embeddinggemma-2
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2">
                <div className="text-[10px] font-bold text-slate-400">
                  TRANSLATE
                </div>
                <div className="font-mono font-bold text-slate-800">
                  {metrics.activeModels.translate}
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2 col-span-2">
                <div className="text-[10px] font-bold text-slate-400">TTS</div>
                <div className="font-mono font-bold text-slate-800">
                  {metrics.activeModels.tts}
                </div>
              </div>
            </div>
            <p className="mt-2 text-[11px] text-slate-500">
              Swap any beta checkpoint ID in <code>.env.local</code> (e.g.{" "}
              <code>SARVAM_CHAT_MODEL=sarvam-105b-conversations</code>) with
              zero code changes.
            </p>
          </div>
        )}

        {/* Live Token Factory (/v2) Catalog & Model Test Bench */}
        <TokenFactoryPanel />

        {/* Latency & reliability totals */}
        {metrics && (
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-600">
              <Activity className="h-4 w-4 text-indigo-600" />
              Live Reliability ({metrics.totals.calls} calls)
            </div>

            {metrics.summary.length === 0 ? (
              <p className="text-xs text-slate-500">
                No Sarvam API calls logged in this workshop yet. Record a fix,
                ask a question, or run the Saaras v4 A/B probe below.
              </p>
            ) : (
              <div className="space-y-2">
                {metrics.summary.map((s) => (
                  <div
                    key={s.capability}
                    className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-extrabold uppercase text-slate-900">
                        {s.capability}{" "}
                        <span className="font-mono text-[10px] font-medium text-slate-500">
                          {s.lastModel}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {s.total} calls · {s.fallbacks} fallback
                        {s.fallbacks === 1 ? "" : "s"}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-black text-emerald-700">
                        {s.successRate}% ok
                      </div>
                      <div className="text-[11px] font-semibold text-slate-600">
                        p50 {s.p50LatencyMs}ms · p95 {s.p95LatencyMs}ms
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Saaras v4 A/B Mode Probe */}
        <div className="space-y-3 rounded-2xl border border-indigo-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Saaras v4 A/B Probe
              </h3>
              <p className="text-[11px] text-slate-500">
                Compare <code>codemix + keyterms</code> vs plain{" "}
                <code>transcribe</code> on one shop-floor clip.
              </p>
            </div>
            <select
              value={probeLang}
              onChange={(e) => setProbeLang(e.target.value as LangCode)}
              className="max-w-[130px] rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-slate-900"
            >
              {LANGUAGE_LIST.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.shortLabel} · {l.label}
                </option>
              ))}
            </select>
          </div>

          <VoiceRecorder
            lang={probeLang}
            draftKey="beta-probe-draft"
            externalClip={clip}
            busy={probing}
            onClipReady={(c) => {
              setClip(c);
              setProbeErr(null);
            }}
            onClear={() => {
              setClip(null);
              setProbeResult(null);
            }}
          />

          {probeErr && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {probeErr}
            </div>
          )}

          {clip && (
            <button
              type="button"
              disabled={probing}
              onClick={runProbe}
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 text-xs font-extrabold text-white disabled:opacity-60"
            >
              {probing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              Run Side-by-Side Comparison
            </button>
          )}

          {probeResult && (
            <div className="grid gap-2.5 pt-1">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs">
                <div className="flex items-center justify-between font-extrabold text-emerald-900">
                  <span>A: codemix + {probeResult.codemixWithKeyterms.keytermsUsed} keyterms</span>
                  <span>{probeResult.codemixWithKeyterms.latencyMs}ms</span>
                </div>
                <p className="mt-1.5 font-medium text-slate-900">
                  “{probeResult.codemixWithKeyterms.transcript || "(empty)"}”
                </p>
                <div className="mt-1 font-mono text-[10px] text-slate-500">
                  req: {probeResult.codemixWithKeyterms.requestId || "n/a"}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <div className="flex items-center justify-between font-extrabold text-slate-800">
                  <span>B: plain transcribe (no keyterms)</span>
                  <span>{probeResult.plainTranscribe.latencyMs}ms</span>
                </div>
                <p className="mt-1.5 font-medium text-slate-900">
                  “{probeResult.plainTranscribe.transcript || "(empty)"}”
                </p>
                <div className="mt-1 font-mono text-[10px] text-slate-500">
                  req: {probeResult.plainTranscribe.requestId || "n/a"}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Tagged Beta Feedback */}
        {metrics && (
          <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wide text-slate-600">
              <span>Human Ratings ({metrics.totals.feedbackTotal})</span>
              <span className="flex items-center gap-2 font-bold normal-case">
                <span className="inline-flex items-center gap-0.5 text-emerald-700">
                  <ThumbsUp className="h-3.5 w-3.5" />
                  {metrics.totals.positiveCount}
                </span>
                <span className="inline-flex items-center gap-0.5 text-red-600">
                  <ThumbsDown className="h-3.5 w-3.5" />
                  {metrics.totals.negativeCount}
                </span>
              </span>
            </div>

            {metrics.recentFeedback.length === 0 ? (
              <p className="text-xs text-slate-500">
                Use the 👍 / 👎 bar on any Ask answer or Record extraction to
                log quality ratings here.
              </p>
            ) : (
              <div className="space-y-2">
                {metrics.recentFeedback.slice(0, 10).map((f) => (
                  <div
                    key={f.id}
                    className="rounded-xl bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className="inline-flex items-center gap-1.5">
                        {f.rating === 1 ? (
                          <ThumbsUp className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <ThumbsDown className="h-3.5 w-3.5 text-red-600" />
                        )}
                        <span className="uppercase">{f.capability}</span>
                        {f.tag && (
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px]">
                            {f.tag}
                          </span>
                        )}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {f.model || ""}
                      </span>
                    </div>
                    {f.comment && (
                      <p className="mt-1 text-slate-700">{f.comment}</p>
                    )}
                    {f.request_id && (
                      <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                        req: {f.request_id}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Recent request_id trace log */}
        {metrics && metrics.recentCalls.length > 0 && (
          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-600">
              Recent Request Traces
            </h3>
            <div className="max-h-60 space-y-1.5 overflow-y-auto">
              {metrics.recentCalls.slice(0, 15).map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px]"
                >
                  <div className="min-w-0">
                    <span className="font-bold uppercase text-slate-800">
                      {t.capability}
                    </span>{" "}
                    <span className="font-mono text-[10px] text-slate-500">
                      {t.language_pair || ""}
                    </span>
                    {t.fallback_used && (
                      <span className="ml-1 rounded bg-amber-100 px-1 text-[9px] font-bold text-amber-800">
                        fallback
                      </span>
                    )}
                    <div className="truncate font-mono text-[9px] text-slate-400">
                      {t.request_id || t.error_code || "no req id"}
                    </div>
                  </div>
                  <div className="shrink-0 text-right font-mono text-[10px]">
                    <span
                      className={
                        t.ok
                          ? "font-bold text-emerald-700"
                          : "font-bold text-red-600"
                      }
                    >
                      {t.http_status ?? "ERR"}
                    </span>{" "}
                    <span className="text-slate-500">{t.latency_ms}ms</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
