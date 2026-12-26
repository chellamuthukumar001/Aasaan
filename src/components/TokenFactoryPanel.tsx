"use client";

import { useEffect, useState } from "react";
import { Cpu, Loader2, Play } from "lucide-react";

interface TfModel {
  id: string;
  displayName: string;
  type: string;
  ownedBy: string;
  access: string;
  accessLabel: string;
  contextLength: number;
  pricingInputInr: number | null;
  pricingOutputInr: number | null;
}

interface BenchResult {
  model: string;
  requestId: string | null;
  latencyMs: number;
  content: string;
  pricingInputInr: number | null;
  pricingOutputInr: number | null;
}

const DEFAULT_SAMPLE =
  "CNC Spindle Mill #1 making grinding noise. Replaced 6205 bearing and cleaned coolant filter. Power isolated first. Took 45 minutes.";

export function TokenFactoryPanel() {
  const [models, setModels] = useState<TfModel[]>([]);
  const [loadingModels, setLoadingModels] = useState(true);
  const [selectedModel, setSelectedModel] = useState("sarvam-105b");
  const [sampleNote, setSampleNote] = useState(DEFAULT_SAMPLE);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<BenchResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/beta/token-factory")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { models?: TfModel[] } | null) => {
        if (!cancelled && d?.models) {
          setModels(d.models);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingModels(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const serverlessChatModels = models.filter(
    (m) => m.type === "chat" && m.access === "standard"
  );

  const handleRun = async () => {
    setRunning(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch("/api/beta/token-factory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: selectedModel,
          sample_note: sampleNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Token Factory benchmark failed.");
        return;
      }
      setResult(data as BenchResult);
    } catch {
      setError("Network error while calling Token Factory.");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#141845]">
          <Cpu className="h-4 w-4 text-[#f5820d]" />
          Token Factory Hub (/v2)
        </div>
        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-extrabold text-indigo-800 ring-1 ring-indigo-200">
          {loadingModels ? "Loading…" : `${models.length} models live`}
        </span>
      </div>

      <p className="text-[11px] leading-relaxed text-slate-600">
        Every LLM extraction, training evaluation, and large-history embedding
        lookup (<code>embeddinggemma-2</code>) runs through{" "}
        <code>https://api.sarvam.ai/v2</code>. Compare serverless chat models
        below:
      </p>

      {/* Compact live model bench */}
      <div className="space-y-2 rounded-xl bg-slate-50 p-3">
        <div className="flex gap-2">
          <select
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            disabled={serverlessChatModels.length === 0}
            className="min-h-[40px] min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-900"
          >
            {serverlessChatModels.length === 0 ? (
              <option value="sarvam-105b">sarvam-105b</option>
            ) : (
              serverlessChatModels.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.displayName} ({m.id})
                </option>
              ))
            )}
          </select>
          <button
            type="button"
            disabled={running}
            onClick={handleRun}
            className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-[#141845] px-3.5 text-xs font-extrabold text-white disabled:opacity-60"
          >
            {running ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#f5820d]" />
            ) : (
              <Play className="h-3.5 w-3.5 text-[#f5820d]" />
            )}
            Test
          </button>
        </div>

        <textarea
          rows={2}
          value={sampleNote}
          onChange={(e) => setSampleNote(e.target.value)}
          className="w-full rounded-xl border border-slate-300 bg-white p-2 text-[11px] text-slate-900"
        />

        {error && (
          <div className="rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-700">
            {error}
          </div>
        )}

        {result && (
          <div className="space-y-1.5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-2.5 text-[11px]">
            <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[10px]">
              <span className="font-bold text-emerald-800">
                {result.model} · {result.latencyMs} ms
              </span>
              <span className="text-slate-600">
                ₹{result.pricingInputInr ?? "?"}/₹{result.pricingOutputInr ?? "?"}{" "}
                per 1M
              </span>
            </div>
            <pre className="max-h-40 overflow-x-auto whitespace-pre-wrap rounded-lg bg-white p-2 font-mono text-[10px] text-slate-800 ring-1 ring-slate-200">
              {result.content}
            </pre>
            {result.requestId && (
              <div className="font-mono text-[9px] text-slate-500">
                req: {result.requestId}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Live catalog strip */}
      {models.length > 0 && (
        <details className="rounded-xl border border-slate-200 bg-slate-50/60 p-2.5 text-[11px]">
          <summary className="cursor-pointer font-extrabold text-[#141845]">
            View live Token Factory catalog ({models.length} models)
          </summary>
          <div className="mt-2 max-h-56 space-y-1.5 overflow-y-auto">
            {models.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-slate-200/70"
              >
                <div className="min-w-0">
                  <div className="truncate font-bold text-slate-900">
                    {m.displayName}{" "}
                    <span className="font-mono text-[10px] font-normal text-slate-500">
                      {m.id}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {m.type} · {m.accessLabel} ·{" "}
                    {m.contextLength > 0
                      ? `${Math.round(m.contextLength / 1000)}k ctx`
                      : ""}
                  </div>
                </div>
                <div className="shrink-0 text-right font-mono text-[10px] text-slate-700">
                  {m.pricingInputInr !== null ? `₹${m.pricingInputInr}` : "—"}
                  {m.pricingOutputInr !== null ? ` / ₹${m.pricingOutputInr}` : ""}
                </div>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
