"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const VIDEO_URL = "/aasaan-loading.mp4?v=4";
const POSTER_URL = "/aasaan-loading-poster.png?v=4";

/**
 * Full-screen 6-second cinematic launch splash playing `public/aasaan-loading.mp4`
 * (180 frames, 30 fps, 6.00 s).
 *
 * Lives in `RootLayout`, so in Next.js App Router:
 * - Plays immediately on every full app open / browser refresh (zero flash).
 * - Never replays when navigating between pages with `<Link>` / bottom nav.
 * - Dismisses cleanly when the full 6 s video ends (`onEnded`), or on tap/click.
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
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setFading(true);
    setTimeout(() => setVisible(false), 450);
  }, []);

  useEffect(() => {
    const vid = videoRef.current;
    if (vid) {
      vid.muted = true;
      vid.defaultMuted = true;
      vid.playsInline = true;
      const playPromise = vid.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          // If autoplay is blocked by browser policy, still let poster show briefly
        });
      }
    }

    // Safety cap (8.5s) in case a browser blocks autoplay completely
    timerRef.current = setTimeout(dismiss, 8500);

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
      className={`fixed inset-0 z-[9999] flex cursor-pointer flex-col items-center justify-center bg-[#090b24] transition-opacity duration-500 ${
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
        className="h-auto w-[min(92vw,540px)] max-h-[86vh] rounded-3xl object-contain shadow-2xl"
      />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          dismiss();
        }}
        className="mt-4 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-[11px] font-bold tracking-wider text-white/80 backdrop-blur transition hover:bg-white/20"
      >
        Skip Intro
      </button>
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
