"use client";

import { useState } from "react";
import { Check, ThumbsDown, ThumbsUp } from "lucide-react";
import type { FeedbackCapability } from "@/lib/types";

const TAGS_BY_CAP: Record<FeedbackCapability, string[]> = {
  stt: ["Tanglish/Hinglish", "Keyterm hit", "Noise handling", "Wrong word"],
  extract: ["Accurate JSON", "Missed field", "Wrong null/guess", "Part name"],
  match: ["Right match", "Wrong match", "Should say no fix", "Cross-lang hit"],
  translate: ["Natural tone", "Awkward phrasing", "Lost technical term", "Script issue"],
  tts: ["Clear voice", "Pronunciation", "Too fast/slow", "Robot artifact"],
  overall: ["Great demo", "Latency issue", "UI clarity", "Bug report"],
};

interface BetaFeedbackBarProps {
  capability: FeedbackCapability;
  model?: string | null;
  requestId?: string | null;
  repairCode?: string | null;
  label?: string;
}

export function BetaFeedbackBar({
  capability,
  model,
  requestId,
  repairCode,
  label = "Rate Sarvam output (Beta)",
  enabled = true,
}: BetaFeedbackBarProps & { enabled?: boolean }) {
  const [rating, setRating] = useState<1 | -1 | null>(null);
  const [tag, setTag] = useState<string>("");
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  if (!enabled) return null;

  const submit = async (chosenRating: 1 | -1, chosenTag?: string) => {
    setSending(true);
    try {
      const res = await fetch("/api/beta/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          capability,
          rating: chosenRating,
          tag: chosenTag || tag || null,
          comment: comment.trim() || null,
          model: model || null,
          request_id: requestId || null,
          repair_code: repairCode || null,
        }),
      });
      if (res.ok) setDone(true);
    } finally {
      setSending(false);
    }
  };

  if (done) {
    return (
      <div className="flex items-center gap-1.5 rounded-xl bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-emerald-700">
        <Check className="h-3.5 w-3.5" />
        Logged to Beta Lab report
      </div>
    );
  }

  return (
    <div className="space-y-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-slate-500">{label}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={sending}
            onClick={() => setRating(1)}
            aria-label="Thumbs up"
            className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${
              rating === 1
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-emerald-400"
            }`}
          >
            <ThumbsUp className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={sending}
            onClick={() => setRating(-1)}
            aria-label="Thumbs down"
            className={`flex h-7 w-7 items-center justify-center rounded-lg border transition ${
              rating === -1
                ? "border-red-600 bg-red-600 text-white"
                : "border-slate-200 bg-white text-slate-600 hover:border-red-400"
            }`}
          >
            <ThumbsDown className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {rating !== null && (
        <div className="space-y-2 pt-0.5">
          <div className="flex flex-wrap gap-1.5">
            {TAGS_BY_CAP[capability].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTag(t)}
                className={`rounded-md px-2 py-1 text-[10px] font-bold transition ${
                  tag === t
                    ? "bg-[#1e3a5f] text-white"
                    : "border border-slate-200 bg-white text-slate-600"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Optional note for Sarvam team…"
              className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-800 placeholder:text-slate-400"
            />
            <button
              type="button"
              disabled={sending}
              onClick={() => submit(rating, tag)}
              className="rounded-lg bg-[#1e3a5f] px-3 py-1 text-[11px] font-extrabold text-white disabled:opacity-60"
            >
              Send
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
