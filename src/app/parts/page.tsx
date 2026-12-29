"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Minus,
  Package,
  Plus,
  Search,
  Wrench,
  XCircle,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import type { SparePartRecord } from "@/lib/types";

interface PartsPayload {
  parts: SparePartRecord[];
  stats: {
    total: number;
    inStock: number;
    outOfStock: number;
    lowStock: number;
  };
}

export default function PartsPage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const [data, setData] = useState<PartsPayload | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "out" | "low">("all");
  const [showAdd, setShowAdd] = useState(false);
  const [busyName, setBusyName] = useState<string | null>(null);

  const [newName, setNewName] = useState("");
  const [newSku, setNewSku] = useState("");
  const [newQty, setNewQty] = useState("2");
  const [newCost, setNewCost] = useState("");
  const [newNotes, setNewNotes] = useState("");
  const [reorderBusy, setReorderBusy] = useState(false);

  const handleReorderWhatsApp = async () => {
    setReorderBusy(true);
    try {
      const r = await fetch("/api/parts/reorder");
      if (!r.ok) return;
      const d = (await r.json()) as { whatsappShareUrl?: string; lowStock?: unknown[] };
      if (!d.lowStock || d.lowStock.length === 0) {
        alert("All spare parts are sufficiently stocked!");
        return;
      }
      if (d.whatsappShareUrl) {
        window.open(d.whatsappShareUrl, "_blank", "noopener,noreferrer");
      }
    } finally {
      setReorderBusy(false);
    }
  };

  const reload = async () => {
    const r = await fetch("/api/parts");
    if (r.ok) {
      setData(await r.json());
    }
  };

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    fetch("/api/parts")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: PartsPayload | null) => {
        if (!cancelled && d) setData(d);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  const canEdit = user?.role === "owner" || user?.role === "technician";

  const updatePart = async (part: SparePartRecord, nextStock: boolean, nextQty: number) => {
    setBusyName(part.normalized_name);
    try {
      const safeQty = Math.max(0, nextQty);
      const res = await fetch("/api/parts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: part.name,
          sku: part.sku,
          in_stock: safeQty === 0 ? false : nextStock,
          quantity: safeQty,
          min_stock: part.min_stock,
          unit_cost: part.unit_cost,
          notes: part.notes,
        }),
      });
      if (res.ok) await reload();
    } finally {
      setBusyName(null);
    }
  };

  const handleAddPart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusyName("__new__");
    try {
      const qty = Math.max(0, parseInt(newQty || "0", 10));
      const res = await fetch("/api/parts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          sku: newSku.trim() || null,
          in_stock: qty > 0,
          quantity: qty,
          min_stock: 1,
          unit_cost: newCost.trim() ? Number(newCost) : null,
          notes: newNotes.trim() || null,
        }),
      });
      if (res.ok) {
        setNewName("");
        setNewSku("");
        setNewQty("2");
        setNewCost("");
        setNewNotes("");
        setShowAdd(false);
        await reload();
      }
    } finally {
      setBusyName(null);
    }
  };

  if (loading || !user) {
    return <VideoLoader label="Loading spare parts…" />;
  }

  const filtered = (data?.parts || []).filter((p) => {
    if (filter === "out" && p.in_stock) return false;
    if (filter === "low" && !(p.in_stock && p.quantity <= p.min_stock))
      return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        (p.sku || "").toLowerCase().includes(q) ||
        (p.machines_used || []).some((m) => m.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <AppShell
      user={user}
      lang={lang}
      onLangChange={setLang}
      title="Spare Parts & Stock"
      backHref="/"
    >
      {!data ? (
        <VideoLoader label="Checking workshop stock…" />
      ) : (
        <div className="space-y-4">
          {/* KPI strip */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="card-elevated rounded-2xl p-3 text-center">
              <div className="text-2xl font-black text-[#141845]">
                {data.stats.total}
              </div>
              <div className="text-[10px] font-bold uppercase text-slate-500">
                Parts Used
              </div>
            </div>
            <div className="card-elevated rounded-2xl p-3 text-center">
              <div className="text-2xl font-black text-emerald-700">
                {data.stats.inStock}
              </div>
              <div className="text-[10px] font-bold uppercase text-slate-500">
                In Stock
              </div>
            </div>
            <div className="card-elevated rounded-2xl p-3 text-center">
              <div
                className={`text-2xl font-black ${
                  data.stats.outOfStock > 0
                    ? "text-red-600"
                    : "text-emerald-700"
                }`}
              >
                {data.stats.outOfStock}
              </div>
              <div className="text-[10px] font-bold uppercase text-slate-500">
                Out of Stock
              </div>
            </div>
          </div>

          {/* Search + Add */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search part, SKU, or machine…"
                className="min-h-[44px] w-full rounded-xl border border-[#141845]/12 bg-white pl-9 pr-3 text-sm"
              />
            </div>
            {canEdit && (
              <button
                type="button"
                onClick={() => setShowAdd((s) => !s)}
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl bg-[#141845] px-3.5 text-xs font-extrabold text-white"
              >
                <Plus className="h-4 w-4 text-[#f5820d]" />
                Add
              </button>
            )}
          </div>

          {canEdit && (data.stats.outOfStock > 0 || data.stats.lowStock > 0) && (
            <button
              type="button"
              disabled={reorderBusy}
              onClick={handleReorderWhatsApp}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3 text-xs font-extrabold text-emerald-900 disabled:opacity-60"
            >
              {reorderBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Package className="h-4 w-4" />
              )}
              Order {data.stats.outOfStock + data.stats.lowStock} Low / Out-of-Stock Parts on WhatsApp
            </button>
          )}

          {/* Filter pills */}
          <div className="flex gap-2">
            {(
              [
                ["all", `All (${data.stats.total})`],
                ["out", `Out of Stock (${data.stats.outOfStock})`],
                ["low", `Low (${data.stats.lowStock})`],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                  filter === k
                    ? "bg-[#141845] text-white"
                    : "bg-white text-slate-600 ring-1 ring-slate-200"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {showAdd && canEdit && (
            <form
              onSubmit={handleAddPart}
              className="card-elevated space-y-2.5 rounded-2xl p-4"
            >
              <div className="text-xs font-black uppercase tracking-wide text-[#141845]">
                Add / Update Spare Part
              </div>
              <input
                type="text"
                required
                placeholder="Part name (e.g. V-Belt A42)"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="SKU"
                  value={newSku}
                  onChange={(e) => setNewSku(e.target.value)}
                  className="min-h-[42px] rounded-xl border border-slate-300 px-2.5 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Qty"
                  value={newQty}
                  onChange={(e) => setNewQty(e.target.value)}
                  className="min-h-[42px] rounded-xl border border-slate-300 px-2.5 text-xs"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="₹ Cost"
                  value={newCost}
                  onChange={(e) => setNewCost(e.target.value)}
                  className="min-h-[42px] rounded-xl border border-slate-300 px-2.5 text-xs"
                />
              </div>
              <input
                type="text"
                placeholder="Shelf / supplier note (optional)"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-xs"
              />
              <button
                type="submit"
                disabled={busyName === "__new__"}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 text-xs font-extrabold text-white"
              >
                {busyName === "__new__" && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Save Part
              </button>
            </form>
          )}

          {/* Parts List */}
          <div className="space-y-2.5">
            {filtered.length === 0 ? (
              <div className="card-elevated rounded-2xl p-6 text-center text-sm text-slate-500">
                No matching parts found.
              </div>
            ) : (
              filtered.map((p) => {
                const isBusy = busyName === p.normalized_name;
                return (
                  <div
                    key={p.normalized_name}
                    className={`card-elevated space-y-2.5 rounded-2xl border-l-4 p-4 ${
                      p.in_stock ? "border-l-emerald-500" : "border-l-red-500"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <Package className="h-4 w-4 shrink-0 text-[#141845]" />
                          <span className="truncate text-sm font-black text-slate-900">
                            {p.name}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                          {p.sku && (
                            <span className="font-mono font-semibold text-slate-600">
                              {p.sku}
                            </span>
                          )}
                          <span>· Used {p.used_count || 0}×</span>
                          {p.unit_cost !== null && (
                            <span>· ₹{p.unit_cost}</span>
                          )}
                        </div>
                      </div>

                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-black ${
                          p.in_stock
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {p.in_stock ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        {p.in_stock ? `In Stock (${p.quantity})` : "Out of Stock"}
                      </span>
                    </div>

                    {(p.machines_used || []).length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {p.machines_used?.map((m) => (
                          <span
                            key={m}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#f6f5f1] px-2 py-0.5 text-[10px] font-bold text-slate-700"
                          >
                            <Wrench className="h-3 w-3 text-[#f5820d]" />
                            {m}
                          </span>
                        ))}
                      </div>
                    )}

                    {p.notes && (
                      <p className="text-[11px] text-slate-500">{p.notes}</p>
                    )}

                    {canEdit && (
                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy || p.quantity <= 0}
                            onClick={() =>
                              updatePart(p, p.quantity - 1 > 0, p.quantity - 1)
                            }
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 disabled:opacity-40"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-[28px] text-center text-xs font-black tabular-nums">
                            {p.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => updatePart(p, true, p.quantity + 1)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            updatePart(
                              p,
                              !p.in_stock,
                              !p.in_stock ? Math.max(1, p.quantity) : 0
                            )
                          }
                          className={`rounded-xl px-3 py-1.5 text-[11px] font-extrabold transition ${
                            p.in_stock
                              ? "border border-red-200 bg-red-50 text-red-700"
                              : "bg-emerald-700 text-white"
                          }`}
                        >
                          {isBusy
                            ? "Updating…"
                            : p.in_stock
                              ? "Mark Out of Stock"
                              : "Mark In Stock"}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
