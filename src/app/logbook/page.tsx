"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  FileScan,
  Loader2,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import {
  isValidLang,
  LANGUAGE_LIST,
  type LangCode,
} from "@/lib/languages";
import type { Machine } from "@/lib/types";

interface DraftRow {
  machine: string | null;
  symptom: string;
  cause: string;
  fix: string;
  partsText: string;
  downtime: string;
  date: string;
}

export default function LogbookPage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const [machines, setMachines] = useState<Machine[]>([]);
  const [machineId, setMachineId] = useState("");
  const [docLang, setDocLang] = useState<string>("indic");
  const [file, setFile] = useState<File | null>(null);

  const [scanning, setScanning] = useState(false);
  const [jobStatus, setJobStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<DraftRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedCount, setSavedCount] = useState<number | null>(null);

  useEffect(() => {
    if (!user) return;
    fetch("/api/machines")
      .then((r) => r.json())
      .then((d: { machines?: Machine[] }) => {
        const list = d.machines || [];
        setMachines(list);
        if (list[0]) setMachineId(list[0].id);
      })
      .catch(() => {});
  }, [user]);

  const pollJob = async (jobId: string) => {
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 2500));
      const res = await fetch(`/api/logbook/${encodeURIComponent(jobId)}`);
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Polling failed.");
        return;
      }
      setJobStatus(data.status);
      if (
        data.status === "completed" ||
        data.status === "partially_completed"
      ) {
        const rows: DraftRow[] = (data.entries || []).map(
          (e: {
            machine: string | null;
            symptom: string | null;
            cause: string | null;
            fix: string | null;
            parts: string[];
            downtime_minutes: number | null;
            date: string | null;
          }) => ({
            machine: e.machine,
            symptom: e.symptom || "",
            cause: e.cause || "",
            fix: e.fix || "",
            partsText: (e.parts || []).join(", "),
            downtime:
              typeof e.downtime_minutes === "number"
                ? String(e.downtime_minutes)
                : "",
            date: e.date || "",
          })
        );
        setDrafts(rows);
        if (rows.length === 0) {
          setError(
            "No repair entries were detected on this page. Try a clearer photo or add a draft manually."
          );
        }
        return;
      }
      if (data.status === "failed" || data.status === "rejected") {
        setError(data.error || "Document AI could not read this page.");
        return;
      }
    }
    setError("Scan is still running — please retry in a moment.");
  };

  const handleScan = async () => {
    if (!file) return;
    setScanning(true);
    setError(null);
    setDrafts([]);
    setSavedCount(null);
    setJobStatus("uploading");
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("language", docLang);
      const res = await fetch("/api/logbook/scan", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not start Document AI scan.");
        return;
      }
      setJobStatus(data.status || "pending");
      await pollJob(data.jobId);
    } catch {
      setError("Network error while uploading logbook page.");
    } finally {
      setScanning(false);
    }
  };

  const handleSaveDrafts = async () => {
    if (!machineId || drafts.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      const langSave: LangCode = isValidLang(docLang) ? docLang : "ta-IN";
      const res = await fetch("/api/logbook/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          machine_id: machineId,
          language: langSave,
          entries: drafts.map((d) => ({
            symptom: d.symptom.trim() || null,
            cause: d.cause.trim() || null,
            fix: d.fix.trim() || null,
            parts: d.partsText
              .split(",")
              .map((p) => p.trim())
              .filter(Boolean),
            downtime_minutes: d.downtime.trim()
              ? Math.max(0, parseInt(d.downtime, 10))
              : null,
            date: d.date.trim() || null,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save drafts.");
        return;
      }
      setSavedCount(data.count);
      setDrafts([]);
    } catch {
      setError("Network error while saving drafts.");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !user) return <VideoLoader label="Opening logbook scanner…" />;

  if (user.role === "worker") {
    return (
      <AppShell
        user={user}
        lang={lang}
        onLangChange={setLang}
        title="Scan Logbook"
        backHref="/"
      >
        <div className="card-elevated rounded-2xl p-5 text-sm font-semibold text-amber-900">
          Only Technicians and Owners can scan paper logbook pages.
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      user={user}
      lang={lang}
      onLangChange={setLang}
      title="Scan Old Logbook"
      backHref="/"
    >
      <div className="space-y-4">
        <div className="hero-brand rounded-3xl p-5 text-white shadow-lg">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#f5820d]">
            <FileScan className="h-4 w-4" />
            Sarvam Document AI · sarvam-vision-v1
          </div>
          <h2 className="mt-1 text-lg font-black">
            Turn paper logbooks into draft repairs
          </h2>
          <p className="mt-1 text-xs text-indigo-100/85">
            Scanned entries are always saved as <b>Pending</b> drafts so the
            owner approves them before workers can see them.
          </p>
        </div>

        <div className="card-elevated space-y-3 rounded-2xl p-4">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[10px] font-black uppercase text-slate-500">
                Assign Machine
              </label>
              <select
                value={machineId}
                onChange={(e) => setMachineId(e.target.value)}
                disabled={machines.length === 0}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-900"
              >
                {machines.length === 0 ? (
                  <option value="">Loading machines…</option>
                ) : (
                  machines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-black uppercase text-slate-500">
                Page Language
              </label>
              <select
                value={docLang}
                onChange={(e) => setDocLang(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-900"
              >
                <option value="indic">Indic (Auto)</option>
                {LANGUAGE_LIST.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label} ({l.nativeLabel})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex min-h-[110px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#141845]/20 bg-[#f6f5f1] p-4 text-center transition hover:border-[#f5820d]">
            <Upload className="h-6 w-6 text-[#141845]" />
            <span className="text-xs font-bold text-[#141845]">
              {file
                ? `${file.name} (${Math.round(file.size / 1024)} KB)`
                : "Tap to snap photo or choose PDF / JPG / PNG"}
            </span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/tiff,application/pdf"
              capture="environment"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="hidden"
            />
          </label>

          <button
            type="button"
            disabled={!file || scanning}
            onClick={handleScan}
            className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#141845] text-sm font-black text-white disabled:opacity-50"
          >
            {scanning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[#f5820d]" />
                Scanning ({jobStatus || "running"})…
              </>
            ) : (
              <>
                <FileScan className="h-4 w-4 text-[#f5820d]" />
                Scan Logbook Page
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
            {error}
          </div>
        )}

        {savedCount !== null && (
          <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-700" />
            <div className="text-sm font-black text-emerald-900">
              Saved {savedCount} draft record{savedCount === 1 ? "" : "s"} as
              Pending!
            </div>
            <Link
              href="/approve"
              className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-emerald-700 px-4 text-xs font-extrabold text-white"
            >
              Review in Owner Approval Queue
            </Link>
          </div>
        )}

        {drafts.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#141845]">
                Extracted Drafts ({drafts.length})
              </h3>
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveDrafts}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-extrabold text-white disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Save All as Pending
              </button>
            </div>

            {drafts.map((row, idx) => (
              <div
                key={idx}
                className="card-elevated space-y-2 rounded-2xl p-4 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-[#141845]">
                    Entry #{idx + 1}{" "}
                    {row.machine ? `· ${row.machine}` : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDrafts((d) => d.filter((_, i) => i !== idx))
                    }
                    className="rounded-lg p-1 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  value={row.symptom}
                  onChange={(e) =>
                    setDrafts((d) =>
                      d.map((r, i) =>
                        i === idx ? { ...r, symptom: e.target.value } : r
                      )
                    )
                  }
                  placeholder="Symptom"
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
                <input
                  value={row.cause}
                  onChange={(e) =>
                    setDrafts((d) =>
                      d.map((r, i) =>
                        i === idx ? { ...r, cause: e.target.value } : r
                      )
                    )
                  }
                  placeholder="Cause"
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
                <textarea
                  rows={2}
                  value={row.fix}
                  onChange={(e) =>
                    setDrafts((d) =>
                      d.map((r, i) =>
                        i === idx ? { ...r, fix: e.target.value } : r
                      )
                    )
                  }
                  placeholder="Fix steps"
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={row.partsText}
                    onChange={(e) =>
                      setDrafts((d) =>
                        d.map((r, i) =>
                          i === idx ? { ...r, partsText: e.target.value } : r
                        )
                      )
                    }
                    placeholder="Parts (comma-sep)"
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                  <input
                    value={row.downtime}
                    onChange={(e) =>
                      setDrafts((d) =>
                        d.map((r, i) =>
                          i === idx ? { ...r, downtime: e.target.value } : r
                        )
                      )
                    }
                    placeholder="Downtime (min)"
                    className="rounded-lg border border-slate-200 px-2.5 py-1.5"
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
