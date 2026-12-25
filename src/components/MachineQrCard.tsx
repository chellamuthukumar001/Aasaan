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
      color: { dark: "#121619", light: "#ffffff" },
    })
      .then((url) => setSvgData(url))
      .catch(() => {});
  }, [fullUrl]);

  return (
    <div className="qr-card flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-sm">
      <div className="text-xs font-extrabold uppercase tracking-wider text-[#1e3a5f]">
        Aasaan · {machine.qr_id}
      </div>
      <h3 className="mt-1 text-base font-extrabold text-slate-900">
        {machine.name}
      </h3>
      {(machine.model_info || machine.location_bay) && (
        <div className="mt-0.5 flex items-center justify-center gap-1.5 text-xs text-slate-500">
          {machine.location_bay && (
            <span className="inline-flex items-center gap-0.5">
              <MapPin className="h-3 w-3" />
              {machine.location_bay}
            </span>
          )}
          {machine.model_info && <span>· {machine.model_info}</span>}
        </div>
      )}

      <div className="my-3 flex h-[168px] w-[168px] items-center justify-center rounded-xl border border-slate-200 bg-white p-2">
        {svgData ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={svgData}
            alt={`QR code for ${machine.name}`}
            className="h-full w-full object-contain"
          />
        ) : (
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-[#1e3a5f]" />
        )}
      </div>

      <p className="text-[11px] font-semibold text-orange-800">
        Scan to ask · Isolate power before repair
      </p>

      <Link
        href={askPath}
        className="no-print mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800"
      >
        Open Ask for This Machine
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}
