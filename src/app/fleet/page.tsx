"use client";

import { useCallback, useEffect, useState } from "react";
import { Building2, Link2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";

interface FleetGroupView {
  id: string;
  name: string;
  plantStats: Array<{
    workshop_id: string;
    workshop_code: string;
    workshop_name: string;
    approved_repairs: number;
    downtime_minutes: number;
  }>;
}

export default function FleetPage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const [groups, setGroups] = useState<FleetGroupView[]>([]);
  const [groupName, setGroupName] = useState("My Plant Fleet");
  const [targetCode, setTargetCode] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const r = await fetch("/api/fleet");
    if (r.ok) setGroups((await r.json()).groups || []);
  }, []);

  useEffect(() => {
    if (!user || user.role !== "owner") return;
    let cancelled = false;
    fetch("/api/fleet")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d) setGroups(d.groups || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/fleet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        group_name: groupName.trim(),
        target_workshop_code: targetCode.trim().toUpperCase(),
      }),
    });
    const d = await res.json();
    if (!res.ok) setMsg(d.error || "Could not link plant.");
    else {
      setTargetCode("");
      setMsg("Plant linked to fleet!");
      await reload();
    }
  };

  if (loading || !user) return <VideoLoader label="Loading fleet…" />;

  return (
    <AppShell user={user} lang={lang} onLangChange={setLang} title="Multi-Plant Fleet" backHref="/">
      <div className="space-y-4">
        <div className="card-elevated rounded-2xl p-4">
          <div className="flex items-center gap-2 text-base font-black text-[#141845]">
            <Building2 className="h-5 w-5 text-[#f5820d]" />
            Multi-Plant / Fleet Rollup
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Link multiple workshops under one owner group to compare approved fixes and downtime across plants.
          </p>
        </div>

        {user.role !== "owner" ? (
          <div className="card-elevated rounded-2xl p-6 text-center text-sm font-semibold text-slate-700">
            Owner access required.
          </div>
        ) : (
          <>
            {msg && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
                {msg}
              </div>
            )}
            <form onSubmit={handleLink} className="card-elevated flex flex-wrap gap-2 rounded-2xl p-4">
              <input
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                placeholder="Fleet group name"
                className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm"
              />
              <input
                required
                value={targetCode}
                onChange={(e) => setTargetCode(e.target.value)}
                placeholder="Plant code (e.g. VNK02)"
                className="min-h-[44px] flex-1 rounded-xl border border-slate-300 bg-white px-3 text-sm uppercase"
              />
              <button
                type="submit"
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#141845] px-4 text-xs font-bold text-white"
              >
                <Link2 className="h-4 w-4" />
                Link Plant
              </button>
            </form>

            {groups.length === 0 ? (
              <div className="card-elevated rounded-2xl border-dashed p-6 text-center text-sm text-slate-500">
                No plant fleet linked yet. Link another workshop code above.
              </div>
            ) : (
              groups.map((g) => (
                <div key={g.id} className="card-elevated space-y-3 rounded-2xl p-4">
                  <div className="text-sm font-black text-[#141845]">{g.name}</div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {g.plantStats.map((p) => (
                      <div key={p.workshop_id} className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                        <div className="font-extrabold text-[#141845]">
                          {p.workshop_name} ({p.workshop_code})
                        </div>
                        <div className="mt-1 text-slate-600">
                          <b>{p.approved_repairs}</b> approved fixes · <b>{p.downtime_minutes}m</b> downtime
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
