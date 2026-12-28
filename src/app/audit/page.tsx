"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import type { AuditLogEntry } from "@/lib/types";

export default function AuditPage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || user.role !== "owner") return;
    let cancelled = false;
    fetch("/api/audit?limit=150")
      .then(async (r) => {
        const d = await r.json();
        if (!cancelled) {
          if (!r.ok) setError(d.error || "Could not load audit logs.");
          else setLogs(d.logs || []);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Network error.");
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (loading || !user) return <VideoLoader label="Loading audit log…" />;

  const visible = logs.filter((l) => {
    if (!filter.trim()) return true;
    const q = filter.toLowerCase();
    return (
      l.action.toLowerCase().includes(q) ||
      l.actor_name.toLowerCase().includes(q) ||
      (l.target_id || "").toLowerCase().includes(q)
    );
  });

  return (
    <AppShell user={user} lang={lang} onLangChange={setLang} title="Audit Log" backHref="/">
      <div className="space-y-4">
        <div className="card-elevated rounded-2xl p-4">
          <div className="flex items-center gap-2 text-base font-black text-[#141845]">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            Immutable Workshop Audit Trail
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Tracks logins, repair approvals, edits, Danger Stop locks, PM actions, and staff changes.
          </p>
        </div>

        {user.role !== "owner" ? (
          <div className="card-elevated rounded-2xl p-6 text-center text-sm font-semibold text-slate-700">
            Owner access required to view the audit trail.
          </div>
        ) : (
          <>
            <input
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filter by action, user, or target ID…"
              className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
            />
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-800">
                {error}
              </div>
            )}
            <div className="card-elevated overflow-x-auto rounded-2xl">
              <table className="w-full min-w-[540px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-bold text-slate-600">
                  <tr>
                    <th className="px-3 py-2.5">Time</th>
                    <th className="px-3 py-2.5">Actor</th>
                    <th className="px-3 py-2.5">Action</th>
                    <th className="px-3 py-2.5">Target</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visible.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-6 text-center text-slate-500">
                        No audit events recorded yet. Run supabase/migration-v4.sql on Supabase to persist events.
                      </td>
                    </tr>
                  ) : (
                    visible.map((l) => (
                      <tr key={l.id}>
                        <td className="px-3 py-2 text-slate-500">
                          {new Date(l.created_at).toLocaleString()}
                        </td>
                        <td className="px-3 py-2 font-semibold text-[#141845]">
                          {l.actor_name} <span className="text-slate-400">({l.actor_role})</span>
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] font-bold text-indigo-800">
                          {l.action}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {l.target_type}{l.target_id ? ` · ${l.target_id.slice(0, 12)}` : ""}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
