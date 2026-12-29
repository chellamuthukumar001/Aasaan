"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Languages,
  Mic,
  ShieldAlert,
  Wrench,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import { getLangConfig } from "@/lib/languages";
import type {
  MatchRejection,
  OpenFault,
  RepairRecord,
  RepairVersionRecord,
} from "@/lib/types";

type TabKey = "pending" | "approved" | "rejected" | "faults" | "rejections";

function ApprovePageInner() {
  const params = useSearchParams();
  const initialTab = (params.get("tab") as TabKey) || "pending";

  const { user, lang, setLang, loading } = useSessionLang();
  const cfg = getLangConfig(lang);

  const [tab, setTab] = useState<TabKey>(initialTab);
  const [repairs, setRepairs] = useState<RepairRecord[]>([]);
  const [faults, setFaults] = useState<OpenFault[]>([]);
  const [rejections, setRejections] = useState<MatchRejection[]>([]);
  const [workshopUsers, setWorkshopUsers] = useState<
    Array<{ id: string; name: string; role: string }>
  >([]);
  const [dangerEditId, setDangerEditId] = useState<string | null>(null);
  const [dangerDraft, setDangerDraft] = useState<{
    is_dangerous: boolean;
    danger_warning: string;
    danger_contact_name: string;
    danger_contact_phone: string;
    trained_user_ids: string[];
  }>({
    is_dangerous: false,
    danger_warning: "",
    danger_contact_name: "",
    danger_contact_phone: "",
    trained_user_ids: [],
  });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [editFix, setEditFix] = useState("");
  const [editNote, setEditNote] = useState("");
  const [versionsByRepair, setVersionsByRepair] = useState<
    Record<string, RepairVersionRecord[]>
  >({});

  const openEditAndVersions = async (r: RepairRecord) => {
    if (editId === r.id) {
      setEditId(null);
      return;
    }
    setEditId(r.id);
    setEditFix(r.fix || "");
    setEditNote("");
    const res = await fetch(`/api/repairs/${r.id}/versions`);
    if (res.ok) {
      const d = await res.json();
      setVersionsByRepair((prev) => ({ ...prev, [r.id]: d.versions || [] }));
    }
  };

  const handleSaveEdit = async (id: string) => {
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch(`/api/repairs/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fix: editFix.trim() || null,
          change_note: editNote.trim() || "Updated in Approval Queue",
        }),
      });
      const d = await res.json();
      if (!res.ok) setNotice(d.error || "Could not update repair.");
      else {
        setEditId(null);
        setNotice(`Saved v${d.repair?.version || 2} (previous version archived).`);
        await loadData();
      }
    } finally {
      setBusyId(null);
    }
  };

  const loadData = useCallback(async () => {
    const [rRes, fRes, rejRes] = await Promise.all([
      fetch("/api/repairs"),
      fetch("/api/faults"),
      fetch("/api/ask/feedback"),
    ]);
    if (rRes.ok) {
      const d = await rRes.json();
      setRepairs(d.repairs || []);
    }
    if (fRes.ok) {
      const d = await fRes.json();
      setFaults(d.faults || []);
    }
    if (rejRes.ok) {
      const d = await rejRes.json();
      setRejections(d.rejections || []);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    Promise.all([
      fetch("/api/repairs"),
      fetch("/api/faults"),
      fetch("/api/ask/feedback"),
      user.role === "owner" ? fetch("/api/users") : Promise.resolve(null),
    ])
      .then(async ([rRes, fRes, rejRes, uRes]) => {
        if (cancelled) return;
        if (rRes.ok) {
          const d = await rRes.json();
          if (!cancelled) setRepairs(d.repairs || []);
        }
        if (fRes.ok) {
          const d = await fRes.json();
          if (!cancelled) setFaults(d.faults || []);
        }
        if (rejRes.ok) {
          const d = await rejRes.json();
          if (!cancelled) setRejections(d.rejections || []);
        }
        if (uRes && uRes.ok) {
          const d = await uRes.json();
          if (!cancelled) setWorkshopUsers(d.users || []);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleRejectionReview = async (
    id: string,
    status: "approved" | "dismissed"
  ) => {
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch(`/api/ask/feedback/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error || "Action failed.");
      } else {
        setNotice(
          status === "approved"
            ? "Note approved — Prism will now factor this into matching."
            : "Note dismissed — ignored during matching."
        );
        await loadData();
      }
    } finally {
      setBusyId(null);
    }
  };

  const openDangerEditor = (r: RepairRecord) => {
    setDangerEditId(r.id);
    setDangerDraft({
      is_dangerous: Boolean(r.is_dangerous),
      danger_warning: r.danger_warning || "",
      danger_contact_name: r.danger_contact_name || "",
      danger_contact_phone: r.danger_contact_phone || "",
      trained_user_ids: Array.isArray(r.trained_user_ids)
        ? r.trained_user_ids
        : [],
    });
  };

  const handleSaveDanger = async (id: string) => {
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch(`/api/repairs/${id}/danger`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          is_dangerous: dangerDraft.is_dangerous,
          danger_warning: dangerDraft.danger_warning.trim() || null,
          danger_contact_name: dangerDraft.danger_contact_name.trim() || null,
          danger_contact_phone: dangerDraft.danger_contact_phone.trim() || null,
          trained_user_ids: dangerDraft.trained_user_ids,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error || "Could not update danger stop settings.");
      } else {
        setDangerEditId(null);
        setNotice(
          dangerDraft.is_dangerous
            ? "Danger Stop enabled — untrained workers will see only the warning and contact."
            : "Danger Stop turned off for this repair."
        );
        await loadData();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleClearReview = async (id: string) => {
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch(`/api/repairs/${id}/review`, {
        method: "PATCH",
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error || "Could not clear review flag.");
      } else {
        setNotice("Marked still valid — fading knowledge warning cleared.");
        await loadData();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDecision = async (id: string, status: "approved" | "rejected") => {
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch(`/api/repairs/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice(data.error || "Action failed.");
      } else {
        setNotice(
          status === "approved"
            ? "Approved! Workers can now match and hear this repair."
            : "Marked rejected. Hidden from worker search."
        );
        await loadData();
      }
    } finally {
      setBusyId(null);
    }
  };

  if (loading || !user) {
    return <VideoLoader label="Loading approval queue…" />;
  }

  const approved = repairs.filter((r) => r.status === "approved");
  const pending = repairs.filter((r) => r.status === "pending");
  const rejected = repairs.filter((r) => r.status === "rejected");
  const openFaults = faults.filter((f) => f.status === "open");
  const pendingRejections = rejections.filter((r) => r.status === "pending");

  const totalDowntime = approved.reduce(
    (sum, r) => sum + (r.downtime_minutes || 0),
    0
  );
  const langSet = new Set(approved.map((r) => r.language));
  const filteredRepairs =
    tab === "pending" ? pending : tab === "approved" ? approved : rejected;

  return (
    <AppShell
      user={user}
      lang={lang}
      onLangChange={setLang}
      title={cfg.ui.ownerApproval}
      backHref="/"
    >
      <div className="space-y-4">
        {/* Workshop Impact micro-dashboard (judge-ready ROI strip) */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-sm">
            <div className="text-2xl font-black text-emerald-700">
              {approved.length}
            </div>
            <div className="text-[11px] font-bold text-slate-500">
              Approved Fixes
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-sm">
            <div className="text-2xl font-black text-[#1e3a5f]">
              {totalDowntime}m
            </div>
            <div className="text-[11px] font-bold text-slate-500">
              Downtime Logged
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-3 text-center shadow-sm">
            <div className="flex items-center justify-center gap-1 text-2xl font-black text-amber-600">
              <Languages className="h-5 w-5" />
              {Math.max(1, langSet.size)}
            </div>
            <div className="text-[11px] font-bold text-slate-500">
              Languages Saved
            </div>
          </div>
        </div>

        {notice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900">
            {notice}
          </div>
        )}

        {user.role !== "owner" && (
          <div className="rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-600">
            Viewing as <b>{user.role}</b>. Only the workshop owner can approve
            or reject repairs.
          </div>
        )}

        {/* Filter tabs */}
        <div className="flex flex-wrap gap-1 rounded-2xl bg-slate-200/70 p-1">
          {(
            [
              ["pending", `Pending (${pending.length})`],
              ["approved", `Live (${approved.length})`],
              ["rejected", `Rej (${rejected.length})`],
              ["faults", `Open (${openFaults.length})`],
              ["rejections", `Not this (${pendingRejections.length})`],
            ] as Array<[TabKey, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`min-h-[40px] flex-1 basis-[28%] rounded-xl px-2 py-2 text-[11px] font-extrabold transition ${
                tab === key
                  ? "bg-white text-[#1B1C4B] shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === "rejections" ? (
          <div className="space-y-3">
            {rejections.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                No &ldquo;Not this&rdquo; match notes yet.
              </div>
            ) : (
              rejections.map((rej) => (
                <div
                  key={rej.id}
                  className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-lg bg-[#1B1C4B] px-2 py-0.5 text-xs font-extrabold text-white">
                      {rej.record_code}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                        rej.status === "approved"
                          ? "bg-emerald-100 text-emerald-800"
                          : rej.status === "dismissed"
                            ? "bg-slate-200 text-slate-600"
                            : "bg-amber-100 text-amber-900"
                      }`}
                    >
                      {rej.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    <b>Query:</b> &ldquo;{rej.query_text}&rdquo;
                  </p>
                  <p className="rounded-lg bg-amber-50 p-2 text-sm font-semibold text-slate-900">
                    <b>Why not:</b> {rej.reason}
                  </p>
                  <div className="text-[11px] text-slate-500">
                    Reported by {rej.reporter_name}
                  </div>
                  {user.role === "owner" && rej.status === "pending" && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyId === rej.id}
                        onClick={() => handleRejectionReview(rej.id, "dismissed")}
                        className="min-h-[48px] rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700"
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        disabled={busyId === rej.id}
                        onClick={() => handleRejectionReview(rej.id, "approved")}
                        className="min-h-[48px] rounded-xl bg-[#1B1C4B] text-xs font-bold text-white"
                      >
                        Approve Note
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        ) : tab === "faults" ? (
          <div className="space-y-3">
            {openFaults.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                No open faults right now. Every machine query matched an
                approved fix!
              </div>
            ) : (
              openFaults.map((f) => (
                <div
                  key={f.id}
                  className="space-y-2.5 rounded-2xl border border-amber-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-extrabold text-amber-900">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      {f.machine_name || "Machine"}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {f.reporter_name}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    “{f.query_text}”
                  </p>
                  {(user.role === "technician" || user.role === "owner") && (
                    <Link
                      href={`/record?m=${encodeURIComponent(f.machine_id)}&fault=${encodeURIComponent(f.id)}`}
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#1e3a5f] text-xs font-extrabold text-white"
                    >
                      <Mic className="h-4 w-4" />
                      Record Fix & Resolve Fault
                    </Link>
                  )}
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRepairs.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                No {tab} repairs in {user.workshopCode}.
              </div>
            ) : (
              filteredRepairs.map((r) => (
                <div
                  key={r.id}
                  className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg bg-[#1e3a5f] px-2 py-0.5 text-xs font-extrabold text-white">
                        {r.record_code}
                      </span>
                      <span className="text-xs font-bold text-slate-700">
                        {r.machine_name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {r.is_dangerous && (
                        <span className="inline-flex items-center gap-1 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-900">
                          <ShieldAlert className="h-3 w-3" />
                          Danger Stop
                        </span>
                      )}
                      {r.needs_review && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                          <AlertTriangle className="h-3 w-3" />
                          Needs review
                        </span>
                      )}
                      {r.is_sample && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                          {cfg.ui.sampleBadge}
                        </span>
                      )}
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                        {r.language}
                      </span>
                    </div>
                  </div>

                  {r.needs_review && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs text-amber-950">
                      <span className="font-semibold">
                        <b>Outdated check:</b>{" "}
                        {r.review_reason ||
                          "A part or machine change was logged after this repair."}
                      </span>
                      {(user.role === "owner" || user.role === "technician") && (
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => handleClearReview(r.id)}
                          className="min-h-[40px] rounded-lg bg-[#1B1C4B] px-3 text-[11px] font-bold text-white disabled:opacity-60"
                        >
                          Mark Still Valid
                        </button>
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5 text-xs text-slate-800">
                    {r.symptom && (
                      <p>
                        <b className="text-slate-500">Symptom:</b> {r.symptom}
                      </p>
                    )}
                    {r.cause && (
                      <p>
                        <b className="text-slate-500">Cause:</b> {r.cause}
                      </p>
                    )}
                    {r.fix && (
                      <p className="rounded-lg bg-slate-50 p-2 font-semibold text-slate-900">
                        <b className="text-slate-500">Fix:</b> {r.fix}
                      </p>
                    )}
                    {(r.noticed_first || r.ruled_out || r.beginner_pitfall) && (
                      <div className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-2">
                        {r.noticed_first && (
                          <p>
                            <b className="text-[#1B1C4B]">Noticed first:</b>{" "}
                            {r.noticed_first}
                          </p>
                        )}
                        {r.ruled_out && (
                          <p>
                            <b className="text-[#1B1C4B]">Ruled out:</b>{" "}
                            {r.ruled_out}
                          </p>
                        )}
                        {r.beginner_pitfall && (
                          <p>
                            <b className="text-[#9a3412]">Beginner watch-out:</b>{" "}
                            {r.beginner_pitfall}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    {r.parts.length > 0 && (
                      <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                        <Wrench className="h-3 w-3" />
                        {r.parts.join(", ")}
                      </span>
                    )}
                    {r.downtime_minutes !== null && (
                      <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">
                        <Clock className="h-3 w-3" />
                        {r.downtime_minutes} min
                      </span>
                    )}
                    <span className="ml-auto">By {r.technician_name}</span>
                  </div>

                  {r.audio_path && (
                    <audio
                      src={`/api/repairs/${r.id}/audio`}
                      controls
                      className="w-full"
                    />
                  )}
                  {r.sound_audio_path && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                      <div className="mb-1 text-[11px] font-bold text-[#1B1C4B]">
                        Machine Sound (playback only — no diagnosis)
                      </div>
                      <audio
                        src={`/api/repairs/${r.id}/sound`}
                        controls
                        className="w-full"
                      />
                    </div>
                  )}

                  {r.media_items && r.media_items.length > 0 && (
                    <div className="grid grid-cols-3 gap-1.5">
                      {r.media_items.map((m, idx) =>
                        m.kind === "video" ? (
                          <video
                            key={m.path}
                            src={`/api/repairs/${r.id}/media/${idx}`}
                            controls
                            className="h-24 w-full rounded-lg border border-slate-200 bg-black object-cover"
                          />
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            key={m.path}
                            src={`/api/repairs/${r.id}/media/${idx}`}
                            alt={m.caption || `Repair photo ${idx + 1}`}
                            className="h-24 w-full rounded-lg border border-slate-200 object-cover"
                          />
                        )
                      )}
                    </div>
                  )}

                  {(user.role === "owner" || user.role === "technician") && (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => openEditAndVersions(r)}
                        className="text-[11px] font-bold text-[#141845] underline"
                      >
                        {editId === r.id
                          ? "Hide Edit & History"
                          : `Edit Fix / History (v${r.version || 1})`}
                      </button>
                      {editId === r.id && (
                        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                          <textarea
                            rows={2}
                            value={editFix}
                            onChange={(e) => setEditFix(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                          />
                          <input
                            type="text"
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            placeholder="Change note (optional)"
                            className="min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                          />
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => handleSaveEdit(r.id)}
                            className="min-h-[38px] w-full rounded-lg bg-[#141845] text-xs font-bold text-white disabled:opacity-60"
                          >
                            Save New Version
                          </button>
                          {(versionsByRepair[r.id] || []).length > 0 && (
                            <div className="space-y-1 border-t border-slate-200 pt-2 text-[11px] text-slate-600">
                              <div className="font-bold text-[#141845]">
                                Previous Versions
                              </div>
                              {(versionsByRepair[r.id] || []).map((v) => (
                                <div key={v.id} className="rounded bg-white p-1.5 ring-1 ring-slate-200">
                                  <b>v{v.version}</b> by {v.edited_by_name}
                                  {v.change_note ? ` — ${v.change_note}` : ""}
                                  <div className="truncate text-slate-500">{v.fix}</div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <p className="rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 text-[11px] italic text-slate-600">
                    “{r.transcript}”
                  </p>

                  {user.role === "owner" && r.status !== "approved" && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => handleDecision(r.id, "rejected")}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 text-xs font-extrabold text-red-700 hover:bg-red-100 disabled:opacity-50"
                      >
                        <XCircle className="h-4 w-4" />
                        Reject
                      </button>
                      <button
                        type="button"
                        disabled={busyId === r.id}
                        onClick={() => handleDecision(r.id, "approved")}
                        className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 text-xs font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Approve
                      </button>
                    </div>
                  )}
                  {user.role === "owner" && r.status === "approved" && (
                    <div className="space-y-2 pt-1">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            dangerEditId === r.id
                              ? setDangerEditId(null)
                              : openDangerEditor(r)
                          }
                          className={`min-h-[44px] rounded-xl border text-xs font-bold ${
                            r.is_dangerous
                              ? "border-red-300 bg-red-50 text-red-800"
                              : "border-slate-200 bg-white text-[#1B1C4B]"
                          }`}
                        >
                          {r.is_dangerous ? "Edit Danger Stop" : "Danger Stop"}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => handleDecision(r.id, "rejected")}
                          className="min-h-[44px] rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-red-50 hover:text-red-700"
                        >
                          Revoke Approval
                        </button>
                      </div>

                      {dangerEditId === r.id && (
                        <div className="space-y-2.5 rounded-xl border border-red-200 bg-red-50/60 p-3">
                          <label className="flex min-h-[40px] cursor-pointer items-center gap-2 text-xs font-extrabold text-red-950">
                            <input
                              type="checkbox"
                              checked={dangerDraft.is_dangerous}
                              onChange={(e) =>
                                setDangerDraft((d) => ({
                                  ...d,
                                  is_dangerous: e.target.checked,
                                }))
                              }
                              className="h-4 w-4 accent-red-700"
                            />
                            Lock this fix for untrained workers (Danger Stop)
                          </label>
                          <input
                            type="text"
                            value={dangerDraft.danger_warning}
                            onChange={(e) =>
                              setDangerDraft((d) => ({
                                ...d,
                                danger_warning: e.target.value,
                              }))
                            }
                            placeholder="Warning shown to untrained workers"
                            className="min-h-[44px] w-full rounded-lg border border-red-200 bg-white px-3 text-xs text-slate-900"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={dangerDraft.danger_contact_name}
                              onChange={(e) =>
                                setDangerDraft((d) => ({
                                  ...d,
                                  danger_contact_name: e.target.value,
                                }))
                              }
                              placeholder="Who to call (name)"
                              className="min-h-[44px] w-full rounded-lg border border-red-200 bg-white px-3 text-xs text-slate-900"
                            />
                            <input
                              type="tel"
                              value={dangerDraft.danger_contact_phone}
                              onChange={(e) =>
                                setDangerDraft((d) => ({
                                  ...d,
                                  danger_contact_phone: e.target.value,
                                }))
                              }
                              placeholder="Phone number"
                              className="min-h-[44px] w-full rounded-lg border border-red-200 bg-white px-3 text-xs text-slate-900"
                            />
                          </div>
                          {workshopUsers.filter((u) => u.role === "worker")
                            .length > 0 && (
                            <div className="space-y-1">
                              <div className="text-[11px] font-bold text-slate-700">
                                Trained workers allowed to view steps:
                              </div>
                              {workshopUsers
                                .filter((u) => u.role === "worker")
                                .map((u) => {
                                  const checked =
                                    dangerDraft.trained_user_ids.includes(u.id);
                                  return (
                                    <label
                                      key={u.id}
                                      className="flex min-h-[36px] cursor-pointer items-center gap-2 text-xs text-slate-800"
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={() =>
                                          setDangerDraft((d) => ({
                                            ...d,
                                            trained_user_ids: checked
                                              ? d.trained_user_ids.filter(
                                                  (id) => id !== u.id
                                                )
                                              : [...d.trained_user_ids, u.id],
                                          }))
                                        }
                                        className="h-4 w-4 accent-[#1B1C4B]"
                                      />
                                      {u.name}
                                    </label>
                                  );
                                })}
                            </div>
                          )}
                          <button
                            type="button"
                            disabled={busyId === r.id}
                            onClick={() => handleSaveDanger(r.id)}
                            className="min-h-[44px] w-full rounded-xl bg-red-700 text-xs font-extrabold text-white disabled:opacity-60"
                          >
                            {busyId === r.id
                              ? "Saving…"
                              : "Save Danger Stop Settings"}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}

export default function ApprovePage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-transparent">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-slate-300 border-t-[#1e3a5f]" />
        </div>
      }
    >
      <ApprovePageInner />
    </Suspense>
  );
}
