"use client";

import { useCallback, useEffect, useState } from "react";
import { UserPlus, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import { LANGUAGE_LIST, type LangCode } from "@/lib/languages";
import type { UserRole } from "@/lib/schemas";

interface StaffItem {
  id: string;
  name: string;
  role: UserRole;
  preferred_lang: LangCode;
  phone: string | null;
  shift: string;
  is_active: boolean;
}

export default function AdminPage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const [staff, setStaff] = useState<StaffItem[]>([]);
  const [name, setName] = useState("");
  const [role, setRole] = useState<UserRole>("worker");
  const [pin, setPin] = useState("");
  const [phone, setPhone] = useState("");
  const [shift, setShift] = useState("General");
  const [prefLang, setPrefLang] = useState<LangCode>("hi-IN");
  const [msg, setMsg] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const r = await fetch("/api/users");
    if (r.ok) setStaff((await r.json()).users || []);
  }, []);

  useEffect(() => {
    if (!user || user.role !== "owner") return;
    let cancelled = false;
    fetch("/api/users")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d) setStaff(d.users || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        role,
        pin: pin.trim(),
        phone: phone.trim() || null,
        shift: shift.trim() || "General",
        preferred_lang: prefLang,
      }),
    });
    const d = await res.json();
    if (!res.ok) setMsg(d.error || "Could not create user.");
    else {
      setName("");
      setPin("");
      setPhone("");
      setMsg("Staff member added.");
      await reload();
    }
  };

  const toggleActive = async (s: StaffItem) => {
    await fetch(`/api/users/${s.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !s.is_active }),
    });
    await reload();
  };

  if (loading || !user) return <VideoLoader label="Loading admin panel…" />;

  return (
    <AppShell user={user} lang={lang} onLangChange={setLang} title="Staff Admin" backHref="/">
      <div className="space-y-4">
        <div className="card-elevated rounded-2xl p-4">
          <div className="flex items-center gap-2 text-base font-black text-[#141845]">
            <Users className="h-5 w-5 text-[#f5820d]" />
            Role-Based Staff Management
          </div>
          <p className="mt-1 text-xs text-slate-600">
            Add workers/technicians, assign shifts & default language, and deactivate departed staff instantly.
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
            <form onSubmit={handleCreate} className="card-elevated grid gap-2.5 rounded-2xl p-4 sm:grid-cols-2">
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
              />
              <input
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="4–6 digit PIN"
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold"
              >
                <option value="worker">Worker (Ask & Train)</option>
                <option value="technician">Technician (Record & Ask)</option>
                <option value="owner">Owner (Full Admin)</option>
              </select>
              <select
                value={prefLang}
                onChange={(e) => setPrefLang(e.target.value as LangCode)}
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
              >
                {LANGUAGE_LIST.map((l) => (
                  <option key={l.code} value={l.code}>{l.label} ({l.nativeLabel})</option>
                ))}
              </select>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone (optional)"
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
              />
              <input
                value={shift}
                onChange={(e) => setShift(e.target.value)}
                placeholder="Shift (e.g. Morning / Night)"
                className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
              />
              <button
                type="submit"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#141845] text-sm font-bold text-white sm:col-span-2"
              >
                <UserPlus className="h-4 w-4" />
                Add Staff Member
              </button>
            </form>

            <div className="space-y-2">
              {staff.map((s) => (
                <div key={s.id} className="card-elevated flex flex-wrap items-center justify-between gap-2 rounded-2xl p-3.5">
                  <div>
                    <div className="text-sm font-extrabold text-[#141845]">
                      {s.name}{" "}
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase text-slate-600">
                        {s.role}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      Shift: {s.shift} · Lang: {s.preferred_lang}{s.phone ? ` · ${s.phone}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleActive(s)}
                    className={`min-h-[36px] rounded-lg px-3 text-xs font-bold ${
                      s.is_active
                        ? "border border-red-200 bg-red-50 text-red-700"
                        : "bg-emerald-600 text-white"
                    }`}
                  >
                    {s.is_active ? "Deactivate" : "Reactivate"}
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
