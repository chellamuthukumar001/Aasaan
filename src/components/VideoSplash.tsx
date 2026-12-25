"use client";

import { useEffect, useState } from "react";

const SPLASH_KEY = "aasaan_splash_v2_seen";

/**
 * Full-screen 6-second cinematic launch splash playing the custom rendered H.264
 * MP4 animation where each piece of the Aasaan logo assembles (Gopuram -> Gear
 * -> Speech Bubble & Voice Waveform -> Comet Wrench Swoosh -> Wordmark).
 */
export function VideoSplash() {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(SPLASH_KEY) === "1") return;
      sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      // ignore
    }

    const startTimer = setTimeout(() => setVisible(true), 0);
    // Allow the full 6.0s video to play (also auto-dismisses onEnded)
    const fadeTimer = setTimeout(() => setFading(true), 6100);
    const hideTimer = setTimeout(() => setVisible(false), 6700);

    return () => {
      clearTimeout(startTimer);
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    setFading(true);
    setTimeout(() => setVisible(false), 420);
  };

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
        src="/aasaan-loading.mp4?v=2"
        poster="/aasaan-loading-poster.png?v=2"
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
          src="/aasaan-loading.mp4?v=2"
          poster="/aasaan-loading-poster.png?v=2"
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
