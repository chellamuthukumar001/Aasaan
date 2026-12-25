"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { ArrowRight, MapPin } from "lucide-react";
import type { Machine } from "@/lib/types";

export function MachineQrCard({
  machine,
  baseUrl,
}: {
  machine: Machine;
  baseUrl: string;
}) {
  const [svgData, setSvgData] = useState<string>("");
  const askPath = `/ask?m=${encodeURIComponent(machine.qr_id)}`;
  const fullUrl = baseUrl ? `${baseUrl}${askPath}` : askPath;

  useEffect(() => {
    QRCode.toDataURL(fullUrl, {
      width: 240,
      margin: 1,
      color: { dark: "#141845", light: "#ffffff" },
    })
      .then((url) => setSvgData(url))
      .catch(() => {});
  }, [fullUrl]);

  return (
    <div className="qr-card card-elevated flex flex-col items-center rounded-3xl p-5 text-center">
      <div className="flex items-center gap-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo.png" alt="Aasaan" className="h-7 w-7 object-contain" />
        <span className="text-xs font-black uppercase tracking-wider text-[#141845]">
          Aasaan · {machine.qr_id}
        </span>
      </div>
      <h3 className="mt-1.5 text-base font-extrabold text-slate-900">
        {machine.name}
      </h3>
      {(machine.model_info || machine.location_bay) && (
        <div className="mt-0.5 flex items-center justify-center gap-1.5 text-xs text-slate-500">
          {machine.location_bay && (
            <span className="inline-flex items-center gap-0.5">
              <MapPin className="h-3 w-3 text-[#f5820d]" />
              {machine.location_bay}
            </span>
          )}
          {machine.model_info && <span>· {machine.model_info}</span>}
        </div>
      )}

      <div className="my-3 flex h-[176px] w-[176px] items-center justify-center rounded-2xl border-2 border-[#141845]/10 bg-white p-2 shadow-inner">
        {svgData ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={svgData}
            alt={`QR code for ${machine.name}`}
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-[#141845]" />
        )}
      </div>

      <p className="rounded-lg bg-orange-50 px-2.5 py-1 text-[11px] font-bold text-orange-800 ring-1 ring-orange-200">
        ⚠ Scan to ask · Isolate power before repair
      </p>

      <Link
        href={askPath}
        className="no-print mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#141845] px-3 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#0e1138] active:scale-[0.98]"
      >
        Open Ask for This Machine
        <ArrowRight className="h-3.5 w-3.5 text-[#f5820d]" />
      </Link>
    </div>
  );
}
