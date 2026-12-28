"use client";

import { useEffect, useRef, useState } from "react";
import { QrCode, X } from "lucide-react";

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<Array<{ rawValue?: string }>>;
}

export function QrScannerModal({
  open,
  onClose,
  onScan,
}: {
  open: boolean;
  onClose: () => void;
  onScan: (qrCode: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [manual, setManual] = useState("");
  const [status, setStatus] = useState<string>("Starting camera…");

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let active = true;
    let raf = 0;

    const extractQr = (raw: string): string => {
      try {
        if (raw.startsWith("http")) {
          const u = new URL(raw);
          return u.searchParams.get("m") || raw;
        }
      } catch {}
      return raw.trim();
    };

    const start = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const vid = videoRef.current;
        if (vid) {
          vid.srcObject = stream;
          await vid.play().catch(() => {});
        }
        const DetectorCtor = (
          window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike }
        ).BarcodeDetector;
        if (!DetectorCtor) {
          setStatus("Camera ready — enter or paste the QR ID below (browser lacks BarcodeDetector).");
          return;
        }
        const detector = new DetectorCtor({ formats: ["qr_code"] });
        setStatus("Point camera at the machine QR sticker");

        const loop = async () => {
          if (!active || !vid) return;
          try {
            const found = await detector.detect(vid);
            if (found[0]?.rawValue) {
              const code = extractQr(found[0].rawValue);
              if (code) {
                active = false;
                onScan(code);
                onClose();
                return;
              }
            }
          } catch {}
          raf = requestAnimationFrame(() => {
            setTimeout(loop, 250);
          });
        };
        loop();
      } catch {
        setStatus("Camera permission denied — enter the QR ID manually below.");
      }
    };
    start();

    return () => {
      active = false;
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [open, onClose, onScan]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-black text-[#141845]">
            <QrCode className="h-5 w-5 text-[#f5820d]" />
            Scan Machine QR
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <video
          ref={videoRef}
          playsInline
          muted
          className="h-52 w-full rounded-xl bg-slate-900 object-cover"
        />
        <p className="text-center text-xs font-semibold text-slate-600">{status}</p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (manual.trim()) {
              onScan(manual.trim());
              onClose();
            }
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={manual}
            onChange={(e) => setManual(e.target.value)}
            placeholder="e.g. SHK-CNC-01"
            className="min-h-[44px] flex-1 rounded-xl border border-slate-300 px-3 text-sm font-semibold"
          />
          <button
            type="submit"
            className="min-h-[44px] rounded-xl bg-[#141845] px-4 text-xs font-bold text-white"
          >
            Go
          </button>
        </form>
      </div>
    </div>
  );
}
