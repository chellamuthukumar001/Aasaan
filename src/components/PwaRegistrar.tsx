"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "aasaan_install_dismissed";

export function PwaRegistrar() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showIosTip, setShowIosTip] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    // Register service worker for native-feel install & offline caching
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true;
    if (isStandalone) return;

    try {
      if (localStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      // ignore
    }

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    // Detect iOS Safari (no beforeinstallprompt event)
    const ua = navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua);
    const isSafari = /safari/.test(ua) && !/crios|fxios|edgios/.test(ua);
    let iosTimer: ReturnType<typeof setTimeout> | null = null;
    if (isIos && isSafari) {
      iosTimer = setTimeout(() => setShowIosTip(true), 2500);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      if (iosTimer) clearTimeout(iosTimer);
    };
  }, []);

  const dismissBanner = () => {
    setDismissed(true);
    setDeferredPrompt(null);
    setShowIosTip(false);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  };

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
  };

  if (dismissed || (!deferredPrompt && !showIosTip)) return null;

  return (
    <div className="no-print fixed left-1/2 top-3 z-50 w-[min(94vw,420px)] -translate-x-1/2 rounded-2xl border border-[#141845]/12 bg-white/95 p-3 shadow-xl backdrop-blur-xl">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icon-192.png"
          alt="Aasaan"
          className="h-11 w-11 shrink-0 rounded-xl ring-1 ring-[#141845]/10"
        />
        <div className="min-w-0 flex-1">
          <div className="text-xs font-black text-[#141845]">
            Install Aasaan App
          </div>
          {deferredPrompt ? (
            <div className="text-[11px] text-slate-500">
              Full-screen phone app · faster launch & offline notes
            </div>
          ) : (
            <div className="flex items-center gap-1 text-[11px] text-slate-600">
              Tap <Share className="inline h-3.5 w-3.5 text-[#141845]" />{" "}
              <b>Share</b> → <b>Add to Home Screen</b>
            </div>
          )}
        </div>
        {deferredPrompt && (
          <button
            type="button"
            onClick={handleInstall}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#141845] px-3 py-2 text-[11px] font-extrabold text-white active:scale-95"
          >
            <Download className="h-3.5 w-3.5 text-[#f5820d]" />
            Install
          </button>
        )}
        <button
          type="button"
          onClick={dismissBanner}
          aria-label="Dismiss"
          className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
