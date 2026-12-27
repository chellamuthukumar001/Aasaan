"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const VIDEO_URL = "/aasaan-loading.mp4?v=6";
const POSTER_URL = "/aasaan-loading-poster.png?v=6";

/**
 * Full-screen 5-second pure-white launch splash playing `public/aasaan-loading.mp4`
 * (150 frames, 30 fps, 5.00 s).
 *
 * Lives in `RootLayout`, so in Next.js App Router:
 * - Plays immediately on every full app open / browser refresh on seamless white.
 * - Never replays during client-side `<Link>` / bottom-nav tab switches.
 * - Dismisses when the full 5 s video ends (`onEnded`), or on tap/click.
 */
export function VideoSplash() {
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const dismissedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    try {
      sessionStorage.setItem("aasaan_splash_v3_seen", "1");
    } catch {
      // ignore storage restrictions
    }
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setFading(true);
    setTimeout(() => setVisible(false), 450);
  }, []);

  useEffect(() => {
    // Skip on subsequent full-page reloads in the same tab session;
    // Replay Intro on /login removes this key so users can watch again.
    try {
      if (sessionStorage.getItem("aasaan_splash_v3_seen") === "1") {
        dismissedRef.current = true;
        const t = setTimeout(() => setVisible(false), 0);
        return () => clearTimeout(t);
      }
    } catch {
      // ignore storage restrictions
    }

    const vid = videoRef.current;
    if (vid) {
      vid.muted = true;
      vid.defaultMuted = true;
      vid.playsInline = true;
      const playPromise = vid.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          // Poster remains visible cleanly until safety cap
        });
      }
    }

    // Safety cap (7.5s) only if a browser blocks autoplay completely
    timerRef.current = setTimeout(dismiss, 7500);

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [dismiss]);

  if (!visible) return null;

  return (
    <div
      onClick={dismiss}
      role="status"
      aria-label="Loading Aasaan"
      className={`fixed inset-0 z-[9999] flex cursor-pointer flex-col items-center justify-center bg-white transition-opacity duration-500 ${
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
        onError={dismiss}
        className="h-auto w-[min(92vw,540px)] max-h-[86vh] object-contain"
      />
      <div className="mt-1 text-center text-base font-extrabold tracking-wide text-[#141845]">
        ஆசான் · आसान
      </div>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          dismiss();
        }}
        className="mt-3 rounded-full border border-[#141845]/15 bg-[#f6f5f1] px-4 py-1.5 text-[11px] font-bold tracking-wider text-[#141845]/70 transition hover:bg-[#141845] hover:text-white"
      >
        Skip Intro
      </button>
    </div>
  );
}

/**
 * Reusable compact white-studio video loader for screen transitions.
 */
export function VideoLoader({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center gap-3 bg-transparent px-6">
      <div className="overflow-hidden rounded-3xl bg-white shadow-xl ring-1 ring-[#141845]/10">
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
