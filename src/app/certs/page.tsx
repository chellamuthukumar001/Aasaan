"use client";

import { useCallback, useEffect, useState } from "react";
import { Award, ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import type { Machine, TrainingCert } from "@/lib/types";

export default function CertsPage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const [certs, setCerts] = useState<TrainingCert[]>([]);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [users, setUsers] = useState<Array<{ id: string; name: string; role: string }>>([]);
  const [userId, setUserId] = useState("");
  const [machineId, setMachineId] = useState("");
  const [score, setScore] = useState("85");
  const [validityDays, setValidityDays] = useState("180");
  const [msg, setMsg] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [cRes, mRes] = await Promise.all([fetch("/api/certs"), fetch("/api/machines")]);
    if (cRes.ok) {
      const cd = await cRes.json();
      setCerts(cd.certs || []);
    }
    if (mRes.ok) {
      const md = await mRes.json();
      const list: Machine[] = md.machines || [];
      setMachines(list);
      setMachineId((prev) => prev || list[0]?.id || "");
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.all([
      fetch("/api/certs"),
      fetch("/api/machines"),
      user.role === "owner" ? fetch("/api/users") : Promise.resolve(null),
    ])
      .then(async ([cRes, mRes, uRes]) => {
        if (cancelled) return;
        if (cRes.ok) setCerts((await cRes.json()).certs || []);
        if (mRes.ok) {
          const list: Machine[] = (await mRes.json()).machines || [];
          setMachines(list);
          setMachineId((prev) => prev || list[0]?.id || "");
        }
        if (uRes && uRes.ok) {
          const ulist = (await uRes.json()).users || [];
          setUsers(ulist);
          setUserId((prev) => prev || ulist[0]?.id || "");
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId || !machineId) return;
    setMsg(null);
    const res = await fetch("/api/certs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: userId,
        machine_id: machineId,
        score: Number(score) || 85,
        validity_days: Number(validityDays) || 180,
      }),
    });
    const d = await res.json();
    if (!res.ok) setMsg(d.error || "Could not issue certificate.");
    else {
      setMsg(d.cert?.passed ? "Safety certificate issued!" : "Score below 70% — marked not passed.");
      await loadAll();
    }
  };

  const toggleRevoke = async (cert: TrainingCert) => {
    const res = await fetch(`/api/certs/${cert.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ revoked: !cert.revoked }),
    });
    if (res.ok) await loadAll();
  };

  if (loading || !user) return <VideoLoader label="Loading certificates…" />;

  const now = new Date().getTime();

  return (
    <AppShell user={user} lang={lang} onLangChange={setLang} title="Safety Certificates" backHref="/training">
      <div className="space-y-4">
        <div className="card-elevated rounded-2xl p-4">
          <div className="flex items-center gap-2 text-base font-black text-[#141845]">
            <Award className="h-5 w-5 text-[#f5820d]" />
            Training Certificates & Danger Stop Expiry
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Workers passing a machine check (≥70%) earn a time-limited safety certificate. Expired or revoked certs stay locked out of Danger Stop steps.
          </p>
        </div>

        {msg && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
            {msg}
          </div>
        )}

        {user.role === "owner" && (
          <form onSubmit={handleIssue} className="card-elevated grid gap-2.5 rounded-2xl p-4 sm:grid-cols-2">
            <select
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
              ))}
            </select>
            <select
              value={machineId}
              onChange={(e) => setMachineId(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
            >
              {machines.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
            <input
              type="number"
              min={0}
              max={100}
              value={score}
              onChange={(e) => setScore(e.target.value)}
              placeholder="Score %"
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
            />
            <input
              type="number"
              min={1}
              max={730}
              value={validityDays}
              onChange={(e) => setValidityDays(e.target.value)}
              placeholder="Valid days"
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
            />
            <button
              type="submit"
              className="min-h-[46px] rounded-xl bg-[#141845] text-sm font-bold text-white sm:col-span-2"
            >
              Issue Safety Certificate
            </button>
          </form>
        )}

        <div className="space-y-2.5">
          {certs.length === 0 ? (
            <div className="card-elevated rounded-2xl border-dashed p-6 text-center text-sm text-slate-500">
              No training certificates issued yet.
            </div>
          ) : (
            certs.map((c) => {
              const expired = new Date(c.expires_at).getTime() <= now;
              const active = c.passed && !c.revoked && !expired;
              return (
                <div key={c.id} className="card-elevated flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
                  <div>
                    <div className="text-sm font-extrabold text-[#141845]">
                      {c.user_name} · {c.machine_name || "Machine"}
                    </div>
                    <div className="text-xs text-slate-600">
                      Score: <b>{c.score}%</b> · Expires {new Date(c.expires_at).toLocaleDateString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black uppercase ${
                        active
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {!active && <ShieldAlert className="h-3 w-3" />}
                      {c.revoked ? "Revoked" : expired ? "Expired" : c.passed ? "Active" : "Failed"}
                    </span>
                    {user.role === "owner" && (
                      <button
                        type="button"
                        onClick={() => toggleRevoke(c)}
                        className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-bold text-slate-700"
                      >
                        {c.revoked ? "Restore" : "Revoke"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </AppShell>
  );
}
