"use client";

import { useEffect, useState } from "react";
import { Download, Printer } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import type { Machine, RepairRecord } from "@/lib/types";

export default function ReportPage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const [machines, setMachines] = useState<Machine[]>([]);
  const [repairs, setRepairs] = useState<RepairRecord[]>([]);
  const [machineId, setMachineId] = useState("");
  const [brandName, setBrandName] = useState("Aasaan");

  useEffect(() => {
    if (!user || user.role === "worker") return;
    let cancelled = false;
    const qs = machineId ? `?machine_id=${encodeURIComponent(machineId)}` : "";
    fetch(`/api/report${qs}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d) return;
        setMachines(d.machines || []);
        setRepairs(d.repairs || []);
        setBrandName(d.workshop?.brand_name || "Aasaan");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, machineId]);

  if (loading || !user) return <VideoLoader label="Preparing maintenance report…" />;

  const totalMin = repairs.reduce((s, r) => s + (r.downtime_minutes || 0), 0);

  return (
    <AppShell user={user} lang={lang} onLangChange={setLang} title="Maintenance Report" backHref="/">
      <div className="space-y-4">
        <div className="no-print card-elevated flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
          <div className="min-w-[200px] flex-1">
            <label className="mb-1 block text-xs font-bold text-slate-600">Filter Machine</label>
            <select
              value={machineId}
              onChange={(e) => setMachineId(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold"
            >
              <option value="">All machines</option>
              {machines.map((m) => (
                <option key={m.id} value={m.id}>{m.name} ({m.qr_id})</option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={`/api/report?format=csv${machineId ? `&machine_id=${encodeURIComponent(machineId)}` : ""}`}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-bold text-[#141845]"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#141845] px-3.5 text-xs font-bold text-white"
            >
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </button>
          </div>
        </div>

        {/* ISO / Shift-Handover Printable Sheet */}
        <article className="card-elevated space-y-4 rounded-2xl bg-white p-6">
          <header className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#141845] pb-3">
            <div>
              <div className="text-xs font-black uppercase tracking-widest text-[#f5820d]">
                {brandName} · ISO / Shift-Handover Maintenance Log
              </div>
              <h1 className="text-xl font-black text-[#141845]">{user.workshopName}</h1>
              <div className="text-xs text-slate-600">
                Code: <b>{user.workshopCode}</b> · Generated {new Date().toLocaleString()}
              </div>
            </div>
            <div className="text-right text-xs">
              <div className="font-black text-[#141845]">{repairs.length} Records</div>
              <div className="text-slate-600">{totalMin} min total downtime</div>
            </div>
          </header>

          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-300 bg-slate-50 font-bold text-slate-700">
              <tr>
                <th className="px-2 py-2">ID</th>
                <th className="px-2 py-2">Machine</th>
                <th className="px-2 py-2">Symptom / Fix</th>
                <th className="px-2 py-2">Parts</th>
                <th className="px-2 py-2">Min</th>
                <th className="px-2 py-2">Tech / Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {repairs.map((r) => (
                <tr key={r.id}>
                  <td className="px-2 py-2 font-mono font-bold text-[#141845]">
                    {r.record_code}
                    {r.is_dangerous && <div className="text-[10px] text-red-700">DANGER</div>}
                  </td>
                  <td className="px-2 py-2 font-semibold">{r.machine_name}</td>
                  <td className="px-2 py-2">
                    <div className="font-semibold text-slate-900">{r.symptom || "—"}</div>
                    <div className="text-slate-600">{r.fix || "—"}</div>
                  </td>
                  <td className="px-2 py-2 text-slate-600">{(r.parts || []).join(", ") || "—"}</td>
                  <td className="px-2 py-2">{r.downtime_minutes ?? "—"}</td>
                  <td className="px-2 py-2">
                    <div>{r.technician_name}</div>
                    <div className="text-[10px] uppercase text-slate-500">{r.status} · v{r.version || 1}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <footer className="grid grid-cols-2 gap-8 border-t border-slate-300 pt-6 text-xs text-slate-600">
            <div>
              <div className="h-8 border-b border-dashed border-slate-400" />
              <div className="mt-1 font-bold">Senior Technician Sign-Off</div>
            </div>
            <div>
              <div className="h-8 border-b border-dashed border-slate-400" />
              <div className="mt-1 font-bold">Plant Owner / QA Verification</div>
            </div>
          </footer>
        </article>
      </div>
    </AppShell>
  );
}
