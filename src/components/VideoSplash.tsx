"use client";

import { useEffect, useState } from "react";

/**
 * Full-screen launch splash playing the custom rendered H.264 MP4 animation
 * (`public/aasaan-loading.mp4`). Plays once per browser session, fades out
 * smoothly when done, and can be skipped with a single tap.
 */
export function VideoSplash() {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem("aasaan_splash_seen") === "1") return;
      sessionStorage.setItem("aasaan_splash_seen", "1");
    } catch {
      // ignore
    }

    const startTimer = setTimeout(() => setVisible(true), 0);
    const fadeTimer = setTimeout(() => setFading(true), 2650);
    const hideTimer = setTimeout(() => setVisible(false), 3150);

    return () => {
      clearTimeout(startTimer);
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    setFading(true);
    setTimeout(() => setVisible(false), 320);
  };

  return (
    <div
      onClick={dismiss}
      role="status"
      aria-label="Loading Aasaan"
      className={`fixed inset-0 z-[100] flex cursor-pointer items-center justify-center bg-[#0e1138] transition-opacity duration-500 ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <video
        src="/aasaan-loading.mp4"
        poster="/aasaan-loading-poster.png"
        autoPlay
        muted
        playsInline
        preload="auto"
        onEnded={dismiss}
        className="h-auto w-[min(86vw,440px)] max-h-[86vh] rounded-3xl object-contain"
      />
      <span className="absolute bottom-6 text-[11px] font-semibold tracking-wider text-white/45">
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
      <div className="overflow-hidden rounded-3xl bg-[#0e1138] shadow-xl ring-1 ring-[#f5820d]/30">
        <video
          src="/aasaan-loading.mp4"
          poster="/aasaan-loading-poster.png"
          autoPlay
          loop
          muted
          playsInline
          className="h-44 w-44 object-cover"
        />
      </div>
      <p className="text-xs font-bold tracking-wide text-[#141845]/75">{label}</p>
    </div>
  );
}
