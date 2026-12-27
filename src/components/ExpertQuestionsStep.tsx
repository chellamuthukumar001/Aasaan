"use client";

import { useState } from "react";
import { ArrowRight, Loader2, SkipForward } from "lucide-react";
import type { LangCode } from "@/lib/languages";
import { VoiceRecorder, type RecordedClip } from "./VoiceRecorder";

export interface ExpertAnswers {
  noticed_first: string;
  ruled_out: string;
  beginner_pitfall: string;
}

const QUESTIONS: Array<{
  key: keyof ExpertAnswers;
  label: string;
  hint: string;
}> = [
  {
    key: "noticed_first",
    label: "What did you notice first?",
    hint: "Sound, smell, heat, vibration, warning light, or reading.",
  },
  {
    key: "ruled_out",
    label: "What did you rule out?",
    hint: "Checks you tried that were NOT the cause.",
  },
  {
    key: "beginner_pitfall",
    label: "What might a beginner get wrong?",
    hint: "Common mistake, tricky bolt, or safety step people miss.",
  },
];

export function ExpertQuestionsStep({
  lang,
  initial,
  onComplete,
  onBack,
}: {
  lang: LangCode;
  initial?: Partial<ExpertAnswers>;
  onComplete: (answers: ExpertAnswers) => void;
  onBack?: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<ExpertAnswers>({
    noticed_first: initial?.noticed_first || "",
    ruled_out: initial?.ruled_out || "",
    beginner_pitfall: initial?.beginner_pitfall || "",
  });
  const [clip, setClip] = useState<RecordedClip | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const q = QUESTIONS[idx];
  const currentVal = answers[q.key];

  const advance = (nextAnswers: ExpertAnswers) => {
    setClip(null);
    setErr(null);
    if (idx + 1 >= QUESTIONS.length) {
      onComplete(nextAnswers);
    } else {
      setIdx(idx + 1);
    }
  };

  const handleUseVoice = async () => {
    if (!clip) return;
    setBusy(true);
    setErr(null);
    try {
      const form = new FormData();
      const ext = clip.mimeType.includes("mp4") ? "m4a" : "webm";
      form.append("file", clip.blob, `expert-q${idx + 1}.${ext}`);
      form.append("language", lang);
      form.append("purpose", "record");
      form.append("consent", "true");

      const res = await fetch("/api/repairs/transcribe", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok || !data.transcript) {
        setErr(
          data.error ||
            "Could not transcribe. You can type your answer or skip."
        );
        return;
      }
      const next = { ...answers, [q.key]: String(data.transcript).trim() };
      setAnswers(next);
      setClip(null);
    } catch {
      setErr("Network error. You can type your answer or skip.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-lg bg-[#1B1C4B] px-2.5 py-1 text-xs font-bold text-white">
          Expert Tip {idx + 1} of 3
        </span>
        <span className="text-xs font-semibold text-slate-500">Optional</span>
      </div>

      <div>
        <h2 className="text-lg font-extrabold leading-snug text-[#1B1C4B]">
          {q.label}
        </h2>
        <p className="mt-1 text-sm text-slate-600">{q.hint}</p>
      </div>

      {err && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-800">
          {err}
        </div>
      )}

      <VoiceRecorder
        key={q.key}
        lang={lang}
        draftKey={`expert-q-${idx}`}
        externalClip={clip}
        busy={busy}
        onClipReady={(c) => {
          setClip(c);
          setErr(null);
        }}
        onClear={() => setClip(null)}
      />

      {clip && (
        <button
          type="button"
          disabled={busy}
          onClick={handleUseVoice}
          className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#1B1C4B] px-4 text-sm font-bold text-white disabled:opacity-60"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />}
          {busy ? "Transcribing…" : "Use This Recording"}
        </button>
      )}

      <div>
        <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">
          Or type answer
        </label>
        <textarea
          rows={2}
          value={currentVal}
          onChange={(e) =>
            setAnswers((prev) => ({ ...prev, [q.key]: e.target.value }))
          }
          placeholder="Leave blank to skip"
          className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-[#1B1C4B] focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        {onBack && idx === 0 ? (
          <button
            type="button"
            onClick={onBack}
            className="min-h-[48px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-700"
          >
            Back
          </button>
        ) : idx > 0 ? (
          <button
            type="button"
            onClick={() => {
              setClip(null);
              setErr(null);
              setIdx(idx - 1);
            }}
            className="min-h-[48px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-700"
          >
            Previous
          </button>
        ) : null}

        <button
          type="button"
          disabled={busy}
          onClick={() => advance({ ...answers, [q.key]: "" })}
          className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-bold text-slate-700"
        >
          <SkipForward className="h-4 w-4" />
          Skip
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() => advance(answers)}
          className="inline-flex min-h-[48px] flex-[1.5] items-center justify-center gap-1.5 rounded-xl bg-[#F28C28] px-4 text-sm font-bold text-[#1B1C4B]"
        >
          {idx + 1 === QUESTIONS.length ? "Review & Save" : "Next"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
