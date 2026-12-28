"use client";

import { useState } from "react";
import { CheckCircle2, Loader2, Volume2 } from "lucide-react";
import { getLangConfig, type LangCode } from "@/lib/languages";
import type { Machine, RepairMediaItem } from "@/lib/types";
import { RepairMediaPicker } from "./RepairMediaPicker";
import { VoiceRecorder, type RecordedClip } from "./VoiceRecorder";

export interface DraftRepairFields {
  machine_id: string;
  symptom: string;
  cause: string;
  fix: string;
  partsText: string;
  downtime_minutes: string;
  language: LangCode;
  transcript: string;
  audio_path: string | null;
  audio_mime: string | null;
  noticed_first?: string;
  ruled_out?: string;
  beginner_pitfall?: string;
  sound_audio_path?: string | null;
  sound_audio_mime?: string | null;
  media_items?: RepairMediaItem[];
}

interface RepairExtractFormProps {
  lang: LangCode;
  machines: Machine[];
  initial: DraftRepairFields;
  warning?: string | null;
  saving: boolean;
  onSave: (fields: DraftRepairFields) => Promise<void>;
  onCancel: () => void;
}

export function RepairExtractForm({
  lang,
  machines,
  initial,
  warning,
  saving,
  onSave,
  onCancel,
}: RepairExtractFormProps) {
  const cfg = getLangConfig(lang);
  const [fields, setFields] = useState<DraftRepairFields>(initial);
  const [formError, setFormError] = useState<string | null>(null);
  const [showSoundRecorder, setShowSoundRecorder] = useState(false);
  const [soundClip, setSoundClip] = useState<RecordedClip | null>(null);
  const [uploadingSound, setUploadingSound] = useState(false);
  const [soundNotice, setSoundNotice] = useState<string | null>(null);

  const handleUploadSound = async (clip: RecordedClip) => {
    setSoundClip(clip);
    setUploadingSound(true);
    setSoundNotice(null);
    try {
      const form = new FormData();
      const ext = clip.mimeType.includes("mp4") ? "m4a" : "webm";
      form.append("file", clip.blob, `machine-sound.${ext}`);
      const res = await fetch("/api/repairs/sound", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setSoundNotice(data.error || "Could not attach sound clip.");
        return;
      }
      setFields((prev) => ({
        ...prev,
        sound_audio_path: data.sound_audio_path,
        sound_audio_mime: data.sound_audio_mime,
      }));
      setSoundNotice("Machine sound attached (playback only — no AI diagnosis).");
    } catch {
      setSoundNotice("Network error while uploading sound clip.");
    } finally {
      setUploadingSound(false);
    }
  };

  const update = <K extends keyof DraftRepairFields>(
    key: K,
    val: DraftRepairFields[K]
  ) => setFields((prev) => ({ ...prev, [key]: val }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!fields.machine_id) {
      setFormError("Please select a machine.");
      return;
    }
    if (!fields.transcript.trim()) {
      setFormError("Transcript cannot be empty.");
      return;
    }
    await onSave(fields);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div>
        <h2 className="text-lg font-extrabold text-slate-900">
          Review & Confirm Before Saving
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Empty fields stay blank (never guessed). Edit anything before saving.
        </p>
      </div>

      {warning && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
          {warning}
        </div>
      )}

      {formError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          {formError}
        </div>
      )}

      <div>
        <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
          Machine *
        </label>
        <select
          value={fields.machine_id}
          onChange={(e) => update("machine_id", e.target.value)}
          className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 focus:border-[#1e3a5f] focus:outline-none"
        >
          <option value="">Select machine…</option>
          {machines.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name} ({m.qr_id})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
          Symptom (What went wrong?)
        </label>
        <input
          type="text"
          value={fields.symptom}
          onChange={(e) => update("symptom", e.target.value)}
          placeholder="null (not mentioned)"
          className="min-h-[46px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1e3a5f] focus:outline-none"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
          Cause
        </label>
        <input
          type="text"
          value={fields.cause}
          onChange={(e) => update("cause", e.target.value)}
          placeholder="null (not mentioned)"
          className="min-h-[46px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1e3a5f] focus:outline-none"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
          Fix Steps
        </label>
        <textarea
          rows={3}
          value={fields.fix}
          onChange={(e) => update("fix", e.target.value)}
          placeholder="null (not mentioned)"
          className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1e3a5f] focus:outline-none"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
            Parts (comma-separated)
          </label>
          <input
            type="text"
            value={fields.partsText}
            onChange={(e) => update("partsText", e.target.value)}
            placeholder="e.g. 6205 Bearing"
            className="min-h-[46px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1e3a5f] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
            Downtime (min)
          </label>
          <input
            type="number"
            min={0}
            max={10080}
            value={fields.downtime_minutes}
            onChange={(e) => update("downtime_minutes", e.target.value)}
            placeholder="null"
            className="min-h-[46px] w-full rounded-xl border border-slate-300 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1e3a5f] focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
          Original Transcript ({fields.language})
        </label>
        <textarea
          rows={3}
          value={fields.transcript}
          onChange={(e) => update("transcript", e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 focus:border-[#1e3a5f] focus:outline-none"
        />
      </div>

      <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
        <div className="text-xs font-extrabold uppercase tracking-wide text-[#1B1C4B]">
          Expert&apos;s Three Questions (Optional)
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            What did you notice first?
          </label>
          <input
            type="text"
            value={fields.noticed_first || ""}
            onChange={(e) => update("noticed_first", e.target.value)}
            placeholder="Skipped if blank"
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            What did you rule out?
          </label>
          <input
            type="text"
            value={fields.ruled_out || ""}
            onChange={(e) => update("ruled_out", e.target.value)}
            placeholder="Skipped if blank"
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            What might a beginner get wrong?
          </label>
          <input
            type="text"
            value={fields.beginner_pitfall || ""}
            onChange={(e) => update("beginner_pitfall", e.target.value)}
            placeholder="Skipped if blank"
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900"
          />
        </div>
      </div>

      <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#1B1C4B]">
            <Volume2 className="h-4 w-4 text-[#F28C28]" />
            Machine Sound (Optional)
          </div>
          <button
            type="button"
            onClick={() => setShowSoundRecorder((s) => !s)}
            className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-[#1B1C4B]"
          >
            {showSoundRecorder
              ? "Hide"
              : fields.sound_audio_path
                ? "Replace"
                : "Attach Sound"}
          </button>
        </div>
        <p className="text-xs text-slate-600">
          Reference playback only. Aasaan does <b>not</b> diagnose faults from
          sound.
        </p>
        {uploadingSound && (
          <div className="text-xs font-semibold text-[#1B1C4B]">
            Uploading sound clip…
          </div>
        )}
        {soundNotice && (
          <div className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 ring-1 ring-slate-200">
            {soundNotice}
          </div>
        )}
        {showSoundRecorder && (
          <VoiceRecorder
            lang={lang}
            draftKey="sound-fingerprint-draft"
            externalClip={soundClip}
            busy={uploadingSound}
            onClipReady={handleUploadSound}
            onClear={() => {
              setSoundClip(null);
              setFields((prev) => ({
                ...prev,
                sound_audio_path: null,
                sound_audio_mime: null,
              }));
              setSoundNotice(null);
            }}
          />
        )}
      </div>

      <RepairMediaPicker
        items={fields.media_items || []}
        onChange={(next) => setFields((prev) => ({ ...prev, media_items: next }))}
      />

      <div className="flex gap-2.5 pt-1">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="min-h-[52px] flex-1 rounded-2xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 hover:bg-slate-50"
        >
          Back
        </button>
        <button
          type="submit"
          disabled={saving}
          className="flex min-h-[52px] flex-[2] items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 text-base font-bold text-white shadow-sm hover:bg-emerald-700 active:scale-[0.98] disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <CheckCircle2 className="h-5 w-5" />
          )}
          {cfg.ui.confirmSave}
        </button>
      </div>
    </form>
  );
}
