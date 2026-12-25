"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Loader2, Plus, Printer } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MachineQrCard } from "@/components/MachineQrCard";
import { useSessionLang } from "@/components/useSessionLang";
import { getLangConfig } from "@/lib/languages";
import type { Machine } from "@/lib/types";

const subscribeNoop = () => () => {};
const getClientOrigin = () =>
  process.env.NEXT_PUBLIC_APP_URL || window.location.origin;
const getServerOrigin = () => process.env.NEXT_PUBLIC_APP_URL || "";

export default function MachinesPage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const cfg = getLangConfig(lang);
  const [machines, setMachines] = useState<Machine[]>([]);
  const baseUrl = useSyncExternalStore(
    subscribeNoop,
    getClientOrigin,
    getServerOrigin
  );
  const [showAdd, setShowAdd] = useState(false);

  const [name, setName] = useState("");
  const [modelInfo, setModelInfo] = useState("");
  const [locationBay, setLocationBay] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const loadMachines = () => {
    fetch("/api/machines")
      .then((r) => r.json())
      .then((d: { machines?: Machine[] }) => setMachines(d.machines || []))
      .catch(() => {});
  };

  useEffect(() => {
    if (user) loadMachines();
  }, [user]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      const res = await fetch("/api/machines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          model_info: modelInfo.trim() || null,
          location_bay: locationBay.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Could not add machine.");
        setSaving(false);
        return;
      }
      setName("");
      setModelInfo("");
      setLocationBay("");
      setShowAdd(false);
      loadMachines();
    } catch {
      setErr("Network error.");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f6f2]">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-300 border-t-[#1e3a5f]" />
      </div>
    );
  }

  return (
    <AppShell
      user={user}
      lang={lang}
      onLangChange={setLang}
      title={cfg.ui.machinesQr}
      backHref="/"
    >
      <div className="space-y-4">
        <div className="no-print flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-bold text-slate-800 hover:bg-slate-50"
          >
            <Printer className="h-4 w-4" />
            Print QR Stickers
          </button>
          {user.role === "owner" && (
            <button
              type="button"
              onClick={() => setShowAdd((s) => !s)}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#1e3a5f] px-4 text-sm font-bold text-white"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          )}
        </div>

        {showAdd && user.role === "owner" && (
          <form
            onSubmit={handleAdd}
            className="no-print space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <h2 className="text-sm font-extrabold text-slate-900">
              Add New Machine
            </h2>
            {err && (
              <div className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {err}
              </div>
            )}
            <input
              type="text"
              required
              placeholder="Machine Name (e.g. Drilling Press #4)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Model (optional)"
                value={modelInfo}
                onChange={(e) => setModelInfo(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
              <input
                type="text"
                placeholder="Bay / Area"
                value={locationBay}
                onChange={(e) => setLocationBay(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={saving}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 text-sm font-bold text-white"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Machine & Generate QR
            </button>
          </form>
        )}

        <div className="print-grid grid gap-4">
          {machines.map((m) => (
            <MachineQrCard key={m.id} machine={m} baseUrl={baseUrl} />
          ))}
        </div>
      </div>
    </AppShell>
  );
}
