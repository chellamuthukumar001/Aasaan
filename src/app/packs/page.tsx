"use client";

import { useEffect, useState } from "react";
import { BookOpen, Download } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import type { KnowledgePack } from "@/lib/knowledge-packs";
import type { Machine } from "@/lib/types";

export default function PacksPage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const [packs, setPacks] = useState<KnowledgePack[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [machineId, setMachineId] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user || user.role === "worker") return;
    let cancelled = false;
    Promise.all([fetch("/api/packs"), fetch("/api/machines")])
      .then(async ([pRes, mRes]) => {
        if (cancelled) return;
        if (pRes.ok) setPacks((await pRes.json()).packs || []);
        if (mRes.ok) {
          const list: Machine[] = (await mRes.json()).machines || [];
          setMachines(list);
          setMachineId((prev) => prev || list[0]?.id || "");
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  const importPack = async (packId: string) => {
    if (!machineId) return;
    setMsg(null);
    const res = await fetch("/api/packs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pack_id: packId, machine_id: machineId }),
    });
    const d = await res.json();
    if (!res.ok) setMsg(d.error || "Import failed.");
    else setMsg(`Imported ${d.imported_count} starter fixes (${(d.record_codes || []).join(", ")}) as PENDING for owner approval.`);
  };

  if (loading || !user) return <VideoLoader label="Loading starter packs…" />;

  return (
    <AppShell user={user} lang={lang} onLangChange={setLang} title="Starter Packs" backHref="/">
      <div className="space-y-4">
        <div className="card-elevated rounded-2xl p-4">
          <div className="flex items-center gap-2 text-base font-black text-[#141845]">
            <BookOpen className="h-5 w-5 text-[#f5820d]" />
            Machine-Model Starter Knowledge Packs
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Opt-in curated checklists for popular Indian MSME machines. Imported records always enter as <b>Pending</b> so your owner reviews them first.
          </p>
        </div>

        {msg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
            {msg}
          </div>
        )}

        {machines.length > 0 && (
          <div className="card-elevated rounded-2xl p-3.5">
            <label className="mb-1 block text-xs font-bold text-slate-600">Target Machine for Import</label>
            <select
              value={machineId}
              onChange={(e) => setMachineId(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold"
            >
              {machines.map((m) => (
                <option key={m.id} value={m.id}>{m.name} ({m.qr_id})</option>
              ))}
            </select>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {packs.map((p) => (
            <div key={p.id} className="card-elevated flex flex-col justify-between gap-3 rounded-2xl p-4">
              <div>
                <div className="text-[10px] font-black uppercase tracking-wider text-[#f5820d]">
                  {p.category} · {p.items.length} fixes
                </div>
                <div className="text-base font-black text-[#141845]">{p.title}</div>
                <p className="mt-1 text-xs text-slate-600">{p.summary}</p>
              </div>
              {user.role === "owner" && (
                <button
                  type="button"
                  onClick={() => importPack(p.id)}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#141845] text-xs font-bold text-white"
                >
                  <Download className="h-4 w-4" />
                  Import as Pending Drafts
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
