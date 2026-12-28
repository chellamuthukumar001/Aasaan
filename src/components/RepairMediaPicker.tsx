"use client";

import { useState } from "react";
import { Camera, Loader2, Trash2 } from "lucide-react";
import type { RepairMediaItem } from "@/lib/types";

export function RepairMediaPicker({
  items,
  onChange,
}: {
  items: RepairMediaItem[];
  onChange: (next: RepairMediaItem[]) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (items.length >= 5) {
      setErr("Maximum 5 photos/videos per repair.");
      return;
    }
    setUploading(true);
    setErr(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/repairs/media", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Upload failed.");
        return;
      }
      onChange([...items, data.media as RepairMediaItem]);
    } catch {
      setErr("Network error while uploading media.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-[#1B1C4B]">
          <Camera className="h-4 w-4 text-[#F28C28]" />
          Repair Photos / Short Video ({items.length}/5)
        </div>
        <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-[#1B1C4B]">
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
          {uploading ? "Uploading…" : "Add Photo/Video"}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
            capture="environment"
            className="hidden"
            disabled={uploading}
            onChange={handleFile}
          />
        </label>
      </div>
      {err && <p className="text-xs font-semibold text-red-700">{err}</p>}
      {items.length > 0 && (
        <ul className="space-y-1.5">
          {items.map((it, idx) => (
            <li
              key={it.path}
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
            >
              <span className="font-semibold text-slate-700">
                {it.kind === "video" ? "Video" : "Photo"} #{idx + 1} · {it.mime}
              </span>
              <button
                type="button"
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                aria-label="Remove attachment"
                className="text-red-600 hover:text-red-800"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
