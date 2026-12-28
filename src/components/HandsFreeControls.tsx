"use client";

import { useState } from "react";
import { Mic, Pause, Play, RotateCcw, Volume2 } from "lucide-react";

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
}

export function HandsFreeControls({
  onPlayRate,
  onStop,
  textToRead,
  lang,
}: {
  onPlayRate?: (rate: number) => void;
  onStop?: () => void;
  textToRead?: string | null;
  lang: string;
}) {
  const [listening, setListening] = useState(false);
  const [lastCmd, setLastCmd] = useState<string | null>(null);

  const replay = (rate = 1) => {
    if (onPlayRate) {
      onPlayRate(rate);
      return;
    }
    if (textToRead && typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(textToRead);
      u.lang = lang;
      u.rate = rate;
      window.speechSynthesis.speak(u);
    }
  };

  const pause = () => {
    if (onStop) onStop();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  const startVoiceCommand = () => {
    if (typeof window === "undefined") return;
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      setLastCmd("Use the big glove-friendly buttons above on this browser.");
      return;
    }
    const rec = new Ctor();
    rec.lang = lang || "en-IN";
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e) => {
      const cmd = (e.results[0]?.[0]?.transcript || "").toLowerCase();
      setLastCmd(`Heard: "${cmd}"`);
      if (cmd.includes("repeat") || cmd.includes("again") || cmd.includes("play")) replay(1);
      else if (cmd.includes("slow")) replay(0.75);
      else if (cmd.includes("stop") || cmd.includes("pause")) pause();
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5">
      <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wide text-[#141845]">
        <Volume2 className="h-3.5 w-3.5 text-[#f5820d]" />
        Hands-Free Glove Controls
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        <button
          type="button"
          onClick={() => replay(1)}
          className="flex min-h-[48px] flex-col items-center justify-center rounded-xl bg-[#141845] text-[10px] font-bold text-white"
        >
          <Play className="h-4 w-4" />
          Play
        </button>
        <button
          type="button"
          onClick={() => replay(0.75)}
          className="flex min-h-[48px] flex-col items-center justify-center rounded-xl border border-slate-300 bg-white text-[10px] font-bold text-[#141845]"
        >
          <RotateCcw className="h-4 w-4" />
          Slow 0.75×
        </button>
        <button
          type="button"
          onClick={pause}
          className="flex min-h-[48px] flex-col items-center justify-center rounded-xl border border-slate-300 bg-white text-[10px] font-bold text-[#141845]"
        >
          <Pause className="h-4 w-4" />
          Stop
        </button>
        <button
          type="button"
          onClick={startVoiceCommand}
          className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl text-[10px] font-bold ${
            listening
              ? "bg-red-600 text-white"
              : "border border-[#f5820d] bg-amber-50 text-[#141845]"
          }`}
        >
          <Mic className="h-4 w-4" />
          {listening ? "Listening" : "Voice Cmd"}
        </button>
      </div>
      {lastCmd && <p className="text-[11px] font-semibold text-slate-600">{lastCmd}</p>}
    </div>
  );
}
