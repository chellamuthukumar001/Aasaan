"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Keyboard, Mic, RotateCcw, Square, Volume2 } from "lucide-react";
import { buildMediaRecorderOptions } from "@/lib/audio-compress";
import { getLangConfig, type LangCode } from "@/lib/languages";
import {
  clearClipOffline,
  loadClipOffline,
  saveClipOffline,
} from "@/lib/offline-queue";

const MAX_RECORD_SECONDS = 30; // Matches Saaras v4 REST API 30s limit

export interface RecordedClip {
  blob: Blob;
  mimeType: string;
  durationSec: number;
  url: string;
  looksSilent: boolean;
  looksNoisy: boolean;
}

interface VoiceRecorderProps {
  lang: LangCode;
  draftKey: string; // e.g. "record-draft" | "ask-draft"
  onClipReady: (clip: RecordedClip) => void;
  onTypeInstead?: () => void;
  busy?: boolean;
  externalClip?: RecordedClip | null;
  onClear?: () => void;
}

function pickBestMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "audio/webm";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return "";
}

export function VoiceRecorder({
  lang,
  draftKey,
  onClipReady,
  onTypeInstead,
  busy = false,
  externalClip,
  onClear,
}: VoiceRecorderProps) {
  const cfg = getLangConfig(lang);
  const [recording, setRecording] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(MAX_RECORD_SECONDS);
  const [level, setLevel] = useState(0); // 0..100 live mic energy
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [localClip, setLocalClip] = useState<RecordedClip | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const maxRmsRef = useRef<number>(0);
  const rmsSamplesRef = useRef<number[]>([]);

  const activeClip = externalClip ?? localClip;

  // Recover any saved clip from IndexedDB on mount (survives spotty network / refresh)
  useEffect(() => {
    let cancelled = false;
    loadClipOffline(draftKey).then((saved) => {
      if (cancelled || !saved || externalClip) return;
      if (saved.blob.size < 1000) {
        clearClipOffline(draftKey).catch(() => {});
        return;
      }
      const url = URL.createObjectURL(saved.blob);
      const recovered: RecordedClip = {
        blob: saved.blob,
        mimeType: saved.mimeType,
        durationSec: saved.durationSec,
        url,
        looksSilent: false,
        looksNoisy: false,
      };
      setLocalClip(recovered);
      onClipReady(recovered);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draftKey]);

  const cleanupStreams = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setLevel(0);
  }, []);

  useEffect(() => {
    return () => {
      cleanupStreams();
    };
  }, [cleanupStreams]);

  const stopRecording = useCallback(() => {
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== "inactive") {
      try {
        if (rec.state === "recording") {
          rec.requestData();
        }
      } catch {
        // ignore if requestData unsupported
      }
      rec.stop();
      setRecording(false);
      // Do NOT stop stream tracks synchronously here — recorder.onstop cleans up
      // AFTER the final audio chunk finishes flushing (prevents empty/truncated clips).
      return;
    }
    setRecording(false);
    cleanupStreams();
  }, [cleanupStreams]);

  const startRecording = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg(
        "Microphone is not supported on this browser. Please type instead."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      streamRef.current = stream;

      // Create & start MediaRecorder FIRST before opening AudioContext (avoids
      // mic contention on Android WebViews / mobile browsers).
      const preferredMime = pickBestMimeType();
      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(
          stream,
          buildMediaRecorderOptions(preferredMime || undefined)
        );
      } catch {
        recorder = preferredMime
          ? new MediaRecorder(stream, { mimeType: preferredMime })
          : new MediaRecorder(stream);
      }

      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onerror = () => {
        cleanupStreams();
        setRecording(false);
        setErrorMsg(
          "Recording stopped unexpectedly. Please try again or type instead."
        );
      };
      recorder.onstop = async () => {
        const rawMime = recorder.mimeType || preferredMime || "audio/webm";
        const finalMime =
          rawMime.split(";")[0].trim().toLowerCase() || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalMime });
        const elapsedMs = Date.now() - startTimeRef.current;
        const durationSec = Math.max(
          1,
          Math.min(MAX_RECORD_SECONDS, Math.round(elapsedMs / 1000))
        );

        const samples = rmsSamplesRef.current;
        const avgRms =
          samples.length > 0
            ? samples.reduce((a, b) => a + b, 0) / samples.length
            : 0.05;
        const maxRms = maxRmsRef.current;

        // Release mic & AudioContext cleanly ONLY after blob is assembled
        cleanupStreams();

        if (blob.size < 1000 || elapsedMs < 350) {
          setErrorMsg(
            "Recording was too short or empty. Tap the mic, speak for at least 1 second, then tap Stop."
          );
          return;
        }

        const looksSilent = maxRms < 0.025 || blob.size < 1500;
        const looksNoisy = avgRms > 0.35;

        const url = URL.createObjectURL(blob);
        const clip: RecordedClip = {
          blob,
          mimeType: finalMime,
          durationSec,
          url,
          looksSilent,
          looksNoisy,
        };
        setLocalClip(clip);
        await saveClipOffline({
          key: draftKey,
          blob,
          mimeType: finalMime,
          durationSec,
          createdAt: Date.now(),
        });
        onClipReady(clip);
      };

      mediaRecorderRef.current = recorder;
      startTimeRef.current = Date.now();
      setSecondsLeft(MAX_RECORD_SECONDS);
      setRecording(true);
      recorder.start(250);

      // Optional live RMS energy meter (starts AFTER MediaRecorder)
      maxRmsRef.current = 0;
      rmsSamplesRef.current = [];
      try {
        const AudioContextCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const ctx = new AudioContextCtor();
        audioCtxRef.current = ctx;
        if (ctx.state === "suspended") {
          ctx.resume().catch(() => {});
        }
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser);
        const data = new Uint8Array(analyser.fftSize);
        const tick = () => {
          analyser.getByteTimeDomainData(data);
          let sumSq = 0;
          for (let i = 0; i < data.length; i++) {
            const v = (data[i] - 128) / 128;
            sumSq += v * v;
          }
          const rms = Math.sqrt(sumSq / data.length);
          if (rms > maxRmsRef.current) maxRmsRef.current = rms;
          rmsSamplesRef.current.push(rms);
          setLevel(Math.min(100, Math.round(rms * 320)));
          rafRef.current = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        // Level meter optional if AudioContext unavailable
      }

      timerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
        const left = MAX_RECORD_SECONDS - elapsed;
        if (left <= 0) {
          stopRecording();
        } else {
          setSecondsLeft(left);
        }
      }, 250);
    } catch (err) {
      cleanupStreams();
      setRecording(false);
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setErrorMsg(
          "Microphone access was denied. Enable mic permission in browser settings, or type your message below."
        );
      } else {
        setErrorMsg(
          "Could not start the microphone. Check if another app is using it, or type instead."
        );
      }
    }
  };

  const handleReset = async () => {
    if (localClip?.url) URL.revokeObjectURL(localClip.url);
    setLocalClip(null);
    setErrorMsg(null);
    await clearClipOffline(draftKey);
    onClear?.();
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      {errorMsg && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!activeClip ? (
        <div className="flex flex-col items-center gap-4 py-2">
          <div className="relative">
            <button
              type="button"
              disabled={busy}
              onClick={recording ? stopRecording : startRecording}
              aria-label={recording ? "Stop recording" : "Start recording"}
              className={`relative z-10 flex h-24 w-24 items-center justify-center rounded-full text-white shadow-lg transition active:scale-95 ${
                recording
                  ? "record-pulse bg-red-600 hover:bg-red-700"
                  : "bg-[#1e3a5f] hover:bg-[#152b47]"
              }`}
            >
              {recording ? (
                <Square className="h-9 w-9 fill-current" />
              ) : (
                <Mic className="h-10 w-10" />
              )}
            </button>
          </div>

          <div className="text-center">
            {recording ? (
              <div className="space-y-1">
                <div className="text-2xl font-black tabular-nums text-red-600">
                  0:{String(secondsLeft).padStart(2, "0")}
                </div>
                <div className="text-xs font-semibold text-slate-500">
                  Tap stop when finished (max 30s)
                </div>
              </div>
            ) : (
              <div className="text-sm font-bold text-slate-700">
                Tap to speak · max {MAX_RECORD_SECONDS}s
              </div>
            )}
          </div>

          {/* Live mic energy bar */}
          <div className="h-2.5 w-full max-w-[240px] overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full transition-all duration-75 ${
                level > 82
                  ? "bg-amber-500"
                  : recording
                    ? "bg-emerald-500"
                    : "bg-slate-300"
              }`}
              style={{ width: `${recording ? Math.max(4, level) : 0}%` }}
            />
          </div>

          {onTypeInstead && !recording && (
            <button
              type="button"
              onClick={onTypeInstead}
              className="mt-1 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
            >
              <Keyboard className="h-4 w-4" />
              {cfg.ui.typeInstead}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-slate-500">
            <span className="inline-flex items-center gap-1.5 text-slate-700">
              <Volume2 className="h-4 w-4 text-[#1e3a5f]" />
              Saved clip ({activeClip.durationSec}s)
            </span>
            <button
              type="button"
              disabled={busy}
              onClick={handleReset}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {cfg.ui.recordAgain}
            </button>
          </div>

          <audio src={activeClip.url} controls className="w-full" />

          {activeClip.looksSilent && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
              Audio sounds very quiet. You can still try processing it, record
              again closer to the mic, or type instead.
            </div>
          )}
          {activeClip.looksNoisy && !activeClip.looksSilent && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
              High background noise detected. Move slightly away from running
              machinery if transcription misses words.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
