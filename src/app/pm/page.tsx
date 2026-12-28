"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarClock, CheckCircle2, Pause, Play } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import type { Machine, PmSchedule } from "@/lib/types";

export default function PmPage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const [machines, setMachines] = useState<Machine[]>([]);
  const [schedules, setSchedules] = useState<PmSchedule[]>([]);
  const [machineId, setMachineId] = useState("");
  const [title, setTitle] = useState("");
  const [intervalDays, setIntervalDays] = useState("30");
  const [assignedTo, setAssignedTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [mRes, pRes] = await Promise.all([fetch("/api/machines"), fetch("/api/pm")]);
    if (mRes.ok) {
      const md = await mRes.json();
      const list: Machine[] = md.machines || [];
      setMachines(list);
      setMachineId((prev) => prev || list[0]?.id || "");
    }
    if (pRes.ok) {
      const pd = await pRes.json();
      setSchedules(pd.schedules || []);
    }
  }, []);

  useEffect(() => {
    if (!user || user.role === "worker") return;
    let cancelled = false;
    Promise.all([fetch("/api/machines"), fetch("/api/pm")])
      .then(async ([mRes, pRes]) => {
        if (cancelled) return;
        if (mRes.ok) {
          const md = await mRes.json();
          const list: Machine[] = md.machines || [];
          setMachines(list);
          setMachineId((prev) => prev || list[0]?.id || "");
        }
        if (pRes.ok) {
          const pd = await pRes.json();
          setSchedules(pd.schedules || []);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!machineId || title.trim().length < 3) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/pm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          machine_id: machineId,
          title: title.trim(),
          interval_days: Number(intervalDays) || 30,
          assigned_to: assignedTo.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) setMsg(data.error || "Failed to create schedule.");
      else {
        setTitle("");
        setAssignedTo("");
        setMsg("Preventive maintenance schedule added.");
        await loadAll();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleAction = async (id: string, action: "complete" | "pause" | "resume") => {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/pm/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        setMsg(action === "complete" ? "Completed! Next due date rolled forward." : "Updated.");
        await loadAll();
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading || !user) return <VideoLoader label="Loading maintenance schedules…" />;

  const now = new Date().getTime();

  return (
    <AppShell user={user} lang={lang} onLangChange={setLang} title="Preventive Maintenance" backHref="/">
      <div className="space-y-4">
        <div className="card-elevated rounded-2xl p-4">
          <div className="flex items-center gap-2 text-base font-black text-[#141845]">
            <CalendarClock className="h-5 w-5 text-[#f5820d]" />
            Preventive Maintenance Reminders
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Schedule recurring inspections (or follow up after 3× repeat faults) to prevent unplanned breakdowns.
          </p>
        </div>

        {msg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900">
            {msg}
          </div>
        )}

        {user.role !== "worker" && (
          <form onSubmit={handleCreate} className="card-elevated space-y-3 rounded-2xl p-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <select
                value={machineId}
                onChange={(e) => setMachineId(e.target.value)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold"
              >
                {machines.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={365}
                value={intervalDays}
                onChange={(e) => setIntervalDays(e.target.value)}
                placeholder="Every N days"
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Flush coolant filter & grease 6205 bearing"
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
              />
              <input
                type="text"
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                placeholder="Assigned tech (optional)"
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="min-h-[46px] w-full rounded-xl bg-[#141845] text-sm font-bold text-white disabled:opacity-60"
            >
              Add Maintenance Reminder
            </button>
          </form>
        )}

        <div className="space-y-2.5">
          {schedules.length === 0 ? (
            <div className="card-elevated rounded-2xl border-dashed p-6 text-center text-sm text-slate-500">
              No preventive maintenance reminders scheduled yet.
            </div>
          ) : (
            schedules.map((s) => {
              const overdue =
                s.status === "active" && new Date(s.next_due_at).getTime() < now;
              return (
                <div
                  key={s.id}
                  className={`card-elevated space-y-2 rounded-2xl p-4 ${
                    overdue ? "border-red-300 bg-red-50/40" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-[#141845]">{s.title}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                        overdue
                          ? "bg-red-600 text-white"
                          : s.status === "paused"
                            ? "bg-slate-200 text-slate-600"
                            : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {overdue ? "Overdue" : s.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600">
                    <b>{s.machine_name || "Machine"}</b> · Every {s.interval_days}d · Next due:{" "}
                    <b>{new Date(s.next_due_at).toLocaleDateString()}</b>
                    {s.assigned_to ? ` · Tech: ${s.assigned_to}` : ""}
                  </div>
                  {user.role !== "worker" && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleAction(s.id, "complete")}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Done
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleAction(s.id, s.status === "paused" ? "resume" : "pause")
                        }
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700"
                      >
                        {s.status === "paused" ? (
                          <><Play className="h-3.5 w-3.5" /> Resume</>
                        ) : (
                          <><Pause className="h-3.5 w-3.5" /> Pause</>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </AppShell>
  );
}
