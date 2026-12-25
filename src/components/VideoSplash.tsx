"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const SPLASH_KEY = "aasaan_splash_v3_seen";
const VIDEO_URL = "/aasaan-loading.mp4?v=3";
const POSTER_URL = "/aasaan-loading-poster.png?v=3";

/**
 * Full-screen 6-second cinematic launch splash playing the custom rendered H.264
 * MP4 animation (`public/aasaan-loading.mp4`, verified 180 frames / 30fps / 6.00s).
 * Strict-Mode safe: never prematurely cancels on React dev double-mount, and
 * dismisses via `onEnded` so the entire 6-second animation plays through cleanly.
 */
export function VideoSplash() {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const dismissedRef = useRef(false);
  const fallbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    try {
      sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      // ignore
    }
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    setFading(true);
    setTimeout(() => setVisible(false), 450);
  }, []);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(SPLASH_KEY) === "1";
    } catch {
      seen = false;
    }
    if (seen) return;

    // Show splash cleanly; do NOT set sessionStorage until playback finishes/skips
    // so React Strict Mode double-mount in dev never swallows the splash.
    const showId = setTimeout(() => {
      dismissedRef.current = false;
      setFading(false);
      setVisible(true);
    }, 0);

    // Safety cap (8.5s) in case a browser blocks autoplay completely
    fallbackTimerRef.current = setTimeout(dismiss, 8500);

    return () => {
      clearTimeout(showId);
      if (fallbackTimerRef.current) {
        clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }
    };
  }, [dismiss]);

  useEffect(() => {
    if (!visible || !videoRef.current) return;
    const vid = videoRef.current;
    vid.currentTime = 0;
    const playPromise = vid.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        // Fallback auto-dismiss if browser strictly blocks autoplay
      });
    }
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      onClick={dismiss}
      role="status"
      aria-label="Loading Aasaan"
      className={`fixed inset-0 z-[100] flex cursor-pointer items-center justify-center bg-[#090b24] transition-opacity duration-500 ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <video
        ref={videoRef}
        src={VIDEO_URL}
        poster={POSTER_URL}
        autoPlay
        muted
        playsInline
        preload="auto"
        onEnded={dismiss}
        className="h-auto w-[min(92vw,520px)] max-h-[90vh] rounded-3xl object-contain"
      />
      <span className="absolute bottom-6 rounded-full bg-white/10 px-3.5 py-1 text-[11px] font-semibold tracking-wider text-white/60 backdrop-blur">
        Tap anywhere to skip
      </span>
    </div>
  );
}

/**
 * Reusable compact video loader for screen transitions / data fetches.
 */
export function VideoLoader({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3 px-6">
      <div className="overflow-hidden rounded-3xl bg-[#090b24] shadow-2xl ring-2 ring-[#f5820d]/40">
        <video
          src={VIDEO_URL}
          poster={POSTER_URL}
          autoPlay
          loop
          muted
          playsInline
          className="h-52 w-52 object-cover"
        />
      </div>
      <p className="text-xs font-extrabold tracking-wide text-[#141845]/80">
        {label}
      </p>
    </div>
  );
}
