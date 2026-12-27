"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, History, Wrench } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import type { Machine, MachineChange } from "@/lib/types";

export default function ChangesPage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const [machines, setMachines] = useState<Machine[]>([]);
  const [changes, setChanges] = useState<MachineChange[]>([]);
  const [machineId, setMachineId] = useState("");
  const [changeType, setChangeType] = useState<"part" | "machine">("part");
  const [summary, setSummary] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [mRes, cRes] = await Promise.all([
      fetch("/api/machines"),
      fetch("/api/changes"),
    ]);
    if (mRes.ok) {
      const md = await mRes.json();
      const list: Machine[] = md.machines || [];
      setMachines(list);
      setMachineId((prev) => prev || list[0]?.id || "");
    }
    if (cRes.ok) {
      const cd = await cRes.json();
      setChanges(cd.changes || []);
    }
  }, []);

  useEffect(() => {
    if (!user || user.role === "worker") return;
    let cancelled = false;
    Promise.all([fetch("/api/machines"), fetch("/api/changes")])
      .then(async ([mRes, cRes]) => {
        if (cancelled) return;
        if (mRes.ok) {
          const md = await mRes.json();
          const list: Machine[] = md.machines || [];
          if (!cancelled) {
            setMachines(list);
            setMachineId((prev) => prev || list[0]?.id || "");
          }
        }
        if (cRes.ok) {
          const cd = await cRes.json();
          if (!cancelled) setChanges(cd.changes || []);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!machineId || summary.trim().length < 3) {
      setError("Choose a machine and describe the change (at least 3 characters).");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/changes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          machine_id: machineId,
          change_type: changeType,
          summary: summary.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not log change.");
        return;
      }
      const flagged = data.flagged_count ?? data.change?.flagged_count ?? 0;
      setSummary("");
      setNotice(
        flagged > 0
          ? `Change logged. ${flagged} older fix${flagged === 1 ? "" : "es"} flagged for technician review.`
          : "Change logged. No older approved fixes needed flagging."
      );
      await loadData();
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  if (loading || !user) {
    return <VideoLoader label="Loading machine changes…" />;
  }

  return (
    <AppShell
      user={user}
      lang={lang}
      onLangChange={setLang}
      title="Changes & Review"
      backHref="/"
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-900">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold text-[#1B1C4B]">
                Fading Knowledge Alert
              </h1>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">
                When a part is replaced or a machine is updated, older repairs on
                that machine are flagged so technicians confirm they still apply.
              </p>
            </div>
          </div>
        </div>

        {user.role === "worker" ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm font-semibold text-slate-700">
            This screen is for workshop owners and technicians.
          </div>
        ) : (
          <>
            {user.role === "owner" ? (
              <form
                onSubmit={handleSubmit}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div className="text-sm font-extrabold text-[#1B1C4B]">
                  Log a part or machine change
                </div>

                <div>
                  <label
                    htmlFor="change-machine"
                    className="mb-1 block text-xs font-bold text-slate-600"
                  >
                    Machine
                  </label>
                  <select
                    id="change-machine"
                    value={machineId}
                    onChange={(e) => setMachineId(e.target.value)}
                    className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
                  >
                    {machines.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.qr_id})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="mb-1 block text-xs font-bold text-slate-600">
                    Change type
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setChangeType("part")}
                      className={`min-h-[48px] rounded-xl border text-sm font-bold ${
                        changeType === "part"
                          ? "border-[#1B1C4B] bg-[#1B1C4B] text-white"
                          : "border-slate-300 bg-white text-slate-700"
                      }`}
                    >
                      Part changed
                    </button>
                    <button
                      type="button"
                      onClick={() => setChangeType("machine")}
                      className={`min-h-[48px] rounded-xl border text-sm font-bold ${
                        changeType === "machine"
                          ? "border-[#1B1C4B] bg-[#1B1C4B] text-white"
                          : "border-slate-300 bg-white text-slate-700"
                      }`}
                    >
                      Machine updated
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="change-summary"
                    className="mb-1 block text-xs font-bold text-slate-600"
                  >
                    What changed?
                  </label>
                  <textarea
                    id="change-summary"
                    required
                    rows={2}
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                    placeholder="e.g. Upgraded main spindle bearing to SKF 6206-2RS"
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
                  />
                </div>

                {error && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-800">
                    {error}
                  </div>
                )}
                {notice && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    {notice}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy || machines.length === 0}
                  className="min-h-[48px] w-full rounded-xl bg-[#F28C28] px-4 text-sm font-extrabold text-[#1B1C4B] disabled:opacity-60"
                >
                  {busy ? "Logging change…" : "Log Change & Flag Older Fixes"}
                </button>
              </form>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
                Read-only view for technicians. Owners log new part or machine
                changes here. Review flagged fixes in the Approval queue.
              </div>
            )}

            <section className="space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-500">
                <History className="h-4 w-4" />
                Change History ({changes.length})
              </div>

              {changes.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                  No part or machine changes logged yet.
                </div>
              ) : (
                changes.map((c) => (
                  <article
                    key={c.id}
                    className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B1C4B] px-2.5 py-1 text-xs font-bold text-white">
                        <Wrench className="h-3.5 w-3.5" />
                        {c.machine_name || "Machine"}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          c.change_type === "part"
                            ? "bg-orange-100 text-orange-900"
                            : "bg-indigo-100 text-[#1B1C4B]"
                        }`}
                      >
                        {c.change_type}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      {c.summary}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span>Logged by {c.creator_name}</span>
                      <span className="font-bold text-amber-800">
                        {c.flagged_count} fix{c.flagged_count === 1 ? "" : "es"}{" "}
                        flagged
                      </span>
                    </div>
                  </article>
                ))
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
