"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  CloudOff,
  Loader2,
  Mic,
  Play,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { AppShell, OnlineStatusDot } from "@/components/AppShell";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import {
  deleteOfflineNote,
  listOfflineNotes,
  updateOfflineNoteStatus,
  type OfflineRepairNote,
} from "@/lib/offline-queue";

const subscribeOnline = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};
const getOnlineSnapshot = () => navigator.onLine;
const getServerOnlineSnapshot = () => true;

export default function OfflineQueuePage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const [notes, setNotes] = useState<OfflineRepairNote[]>([]);
  const online = useSyncExternalStore(
    subscribeOnline,
    getOnlineSnapshot,
    getServerOnlineSnapshot
  );
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const loadNotes = async () => {
    const list = await listOfflineNotes();
    setNotes(list);
    setUrls((prev) => {
      Object.values(prev).forEach((u) => URL.revokeObjectURL(u));
      const next: Record<string, string> = {};
      for (const n of list) {
        next[n.id] = URL.createObjectURL(n.blob);
      }
      return next;
    });
  };

  useEffect(() => {
    let cancelled = false;
    listOfflineNotes()
      .then((list) => {
        if (cancelled) return;
        setNotes(list);
        const next: Record<string, string> = {};
        for (const n of list) {
          next[n.id] = URL.createObjectURL(n.blob);
        }
        setUrls(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const processNote = async (note: OfflineRepairNote) => {
    if (!navigator.onLine) {
      setNotice("Still offline — note remains safely saved on this device.");
      return;
    }
    setProcessingId(note.id);
    setNotice(null);
    await updateOfflineNoteStatus(note.id, "processing");

    try {
      const form = new FormData();
      const ext = note.mimeType.includes("mp4") ? "m4a" : "webm";
      form.append("file", note.blob, `offline-${note.id}.${ext}`);
      form.append("language", note.language);
      form.append("purpose", "record");
      form.append("consent", "true");

      const sttRes = await fetch("/api/repairs/transcribe", {
        method: "POST",
        body: form,
      });
      const stt = await sttRes.json();
      if (!sttRes.ok) {
        await updateOfflineNoteStatus(
          note.id,
          "failed",
          stt.error || "Transcription failed."
        );
        await loadNotes();
        return;
      }

      const extRes = await fetch("/api/repairs/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: stt.transcript,
          language: stt.language_code || note.language,
          selected_machine_id: note.machineId,
        }),
      });
      const extData = await extRes.json();

      // Save extracted note as pending/approved draft directly
      const saveRes = await fetch("/api/repairs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          machine_id: extData.suggested_machine_id || note.machineId,
          symptom: extData.extraction?.symptom || null,
          cause: extData.extraction?.cause || null,
          fix: extData.extraction?.fix || null,
          parts: extData.extraction?.parts || [],
          downtime_minutes: extData.extraction?.downtime_minutes ?? null,
          language: stt.language_code || note.language,
          transcript: stt.transcript,
          audio_path: stt.audio_path || null,
          audio_mime: stt.audio_mime || note.mimeType,
          consent_given: true,
        }),
      });
      if (!saveRes.ok) {
        const err = await saveRes.json().catch(() => ({}));
        await updateOfflineNoteStatus(
          note.id,
          "failed",
          err.error || "Could not save repair."
        );
        await loadNotes();
        return;
      }

      const saved = await saveRes.json();
      await deleteOfflineNote(note.id);
      setNotice(
        `Processed & saved as ${saved.repair?.record_code || "repair"} (${saved.repair?.status}).`
      );
      await loadNotes();
    } catch {
      await updateOfflineNoteStatus(
        note.id,
        "failed",
        "Network error. Will retry later."
      );
      await loadNotes();
    } finally {
      setProcessingId(null);
    }
  };

  const processAll = async () => {
    for (const n of notes) {
      await processNote(n);
    }
  };

  if (loading || !user) {
    return <VideoLoader label="Loading offline queue…" />;
  }

  return (
    <AppShell
      user={user}
      lang={lang}
      onLangChange={setLang}
      title="Offline Voice Queue"
      backHref="/"
    >
      <div className="space-y-4">
        <div className="card-elevated flex items-center justify-between rounded-2xl p-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-[#f5820d]">
              <CloudOff className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-black text-[#141845]">
                {notes.length} Saved Voice Note{notes.length === 1 ? "" : "s"}
              </div>
              <div className="text-[11px] text-slate-500">
                Stored safely on your phone until processed
              </div>
            </div>
          </div>
          <OnlineStatusDot online={online} />
        </div>

        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900">
            {notice}
          </div>
        )}

        {notes.length > 0 && online && (
          <button
            type="button"
            disabled={processingId !== null}
            onClick={processAll}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#141845] text-sm font-extrabold text-white shadow-sm disabled:opacity-60"
          >
            <UploadCloud className="h-4 w-4 text-[#f5820d]" />
            Process All Queued Notes Now
          </button>
        )}

        {notes.length === 0 ? (
          <div className="card-elevated space-y-3 rounded-3xl p-8 text-center">
            <CloudOff className="mx-auto h-10 w-10 text-slate-300" />
            <div className="text-sm font-bold text-slate-700">
              Your offline queue is empty
            </div>
            <p className="text-xs text-slate-500">
              When recording without Wi-Fi or mobile signal, tap{" "}
              <b>Save Offline</b> to keep voice notes here and process them
              later.
            </p>
            <Link
              href="/record"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#141845] px-4 text-xs font-extrabold text-white"
            >
              <Mic className="h-4 w-4 text-[#f5820d]" />
              Go to Record
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {notes.map((n) => (
              <div
                key={n.id}
                className="card-elevated space-y-2.5 rounded-2xl p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-black text-[#141845]">
                      {n.machineName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {n.language} · {n.durationSec}s ·{" "}
                      {new Date(n.createdAt).toLocaleString()}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                      n.status === "failed"
                        ? "bg-red-100 text-red-700"
                        : n.status === "processing"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {n.status}
                  </span>
                </div>

                {urls[n.id] && (
                  <audio src={urls[n.id]} controls className="w-full" />
                )}

                {n.lastError && (
                  <div className="rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-red-700">
                    {n.lastError}
                  </div>
                )}

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={processingId !== null}
                    onClick={() => processNote(n)}
                    className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-700 text-xs font-extrabold text-white disabled:opacity-60"
                  >
                    {processingId === n.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    Process Now
                  </button>
                  <button
                    type="button"
                    disabled={processingId !== null}
                    onClick={async () => {
                      await deleteOfflineNote(n.id);
                      await loadNotes();
                    }}
                    className="flex h-[42px] w-[42px] items-center justify-center rounded-xl border border-red-200 bg-red-50 text-red-700"
                    aria-label="Delete note"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
