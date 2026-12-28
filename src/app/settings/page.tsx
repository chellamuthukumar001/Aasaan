"use client";

import { useEffect, useState } from "react";
import { CreditCard, Download, Palette, Send, Settings, Webhook } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useSessionLang } from "@/components/useSessionLang";
import { VideoLoader } from "@/components/VideoSplash";
import type { PlanDefinition } from "@/lib/billing";
import type { WebhookDelivery, WorkshopSettings } from "@/lib/types";

type Tab = "brand" | "digest" | "webhooks" | "billing";

export default function SettingsPage() {
  const { user, lang, setLang, loading } = useSessionLang();
  const [tab, setTab] = useState<Tab>("brand");
  const [settings, setSettings] = useState<WorkshopSettings | null>(null);
  const [digestPreview, setDigestPreview] = useState<string>("");
  const [watiPhone, setWatiPhone] = useState<string>("");
  const [watiText, setWatiText] = useState<string>("Hi from Aasaan via Wati API!");
  const [watiSandbox, setWatiSandbox] = useState<boolean>(true);
  const [deliveries, setDeliveries] = useState<WebhookDelivery[]>([]);
  const [billing, setBilling] = useState<{
    plans: PlanDefinition[];
    currentTier: string;
    usedMachines: number;
    maxMachines: number;
    apiUsage: number;
    monthlyApiQuota: number;
    razorpayConfigured: boolean;
  } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user || user.role !== "owner") return;
    let cancelled = false;
    Promise.all([
      fetch("/api/settings"),
      fetch("/api/digest"),
      fetch("/api/integrations"),
      fetch("/api/billing"),
    ])
      .then(async ([sRes, dRes, iRes, bRes]) => {
        if (cancelled) return;
        if (sRes.ok) setSettings((await sRes.json()).settings);
        if (dRes.ok) setDigestPreview((await dRes.json()).digest?.textSummary || "");
        if (iRes.ok) setDeliveries((await iRes.json()).deliveries || []);
        if (bRes.ok) setBilling(await bRes.json());
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setMsg(null);
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        downtime_rate_per_hour: Number(settings.downtime_rate_per_hour) || 0,
        currency_symbol: settings.currency_symbol || "₹",
        brand_name: settings.brand_name || null,
        brand_primary_color: settings.brand_primary_color || null,
        brand_accent_color: settings.brand_accent_color || null,
        digest_recipient: settings.digest_recipient || null,
        webhook_url: settings.webhook_url || "",
        webhook_secret: settings.webhook_secret || null,
        baseline_mttr_minutes: Number(settings.baseline_mttr_minutes) || 90,
      }),
    });
    const d = await res.json();
    if (!res.ok) setMsg(d.error || "Could not save settings.");
    else setMsg("Settings saved.");
  };

  const testWebhook = async () => {
    setMsg(null);
    const res = await fetch("/api/integrations", { method: "POST" });
    const d = await res.json();
    setMsg(d.ok ? `Webhook OK (HTTP ${d.status})` : d.error || "Webhook test failed.");
  };

  const sendDigest = async () => {
    setMsg(null);
    const res = await fetch("/api/digest", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const d = await res.json();
    setMsg(res.ok ? `Digest sent via ${d.channel}!` : d.error || "Could not send digest.");
  };

  const sendWatiTest = async () => {
    if (!watiPhone.trim()) {
      setMsg("Enter your WhatsApp phone number (with country code, e.g. 919876543210).");
      return;
    }
    setMsg(null);
    const res = await fetch("/api/whatsapp/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        phone: watiPhone.trim(),
        text: watiText.trim() || "Hi from Aasaan via Wati API!",
        sandbox: watiSandbox,
      }),
    });
    const d = await res.json();
    setMsg(
      res.ok
        ? `Sent via Wati to ${d.target} (HTTP ${d.status})!`
        : d.error || "Could not send via Wati."
    );
  };

  const startCheckout = async (tier: string) => {
    setMsg(null);
    const res = await fetch("/api/billing/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan_tier: tier }),
    });
    const d = await res.json();
    setMsg(res.ok ? `Order created: ${d.order_id}` : d.error || "Checkout unavailable.");
  };

  if (loading || !user) return <VideoLoader label="Loading settings…" />;

  return (
    <AppShell user={user} lang={lang} onLangChange={setLang} title="Workshop Settings" backHref="/">
      <div className="space-y-4">
        <div className="card-elevated flex flex-wrap items-center justify-between gap-2 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-base font-black text-[#141845]">
            <Settings className="h-5 w-5 text-[#f5820d]" />
            Branding, Integrations, Digest & Billing
          </div>
          {user.role === "owner" && (
            <a
              href="/api/backup"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-[#141845]"
            >
              <Download className="h-4 w-4" />
              Backup JSON
            </a>
          )}
        </div>

        {user.role !== "owner" ? (
          <div className="card-elevated rounded-2xl p-6 text-center text-sm font-semibold text-slate-700">
            Owner access required.
          </div>
        ) : (
          <>
            {msg && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-950">
                {msg}
              </div>
            )}

            <div className="flex flex-wrap gap-1 rounded-2xl bg-slate-200/70 p-1">
              {([
                ["brand", "White-Label", Palette],
                ["digest", "Digest & WA", Send],
                ["webhooks", "ERP Webhooks", Webhook],
                ["billing", "Billing & Quota", CreditCard],
              ] as const).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold ${
                    tab === key ? "bg-white text-[#141845] shadow-sm" : "text-slate-600"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>

            {settings && tab !== "billing" && (
              <form onSubmit={saveSettings} className="card-elevated space-y-3 rounded-2xl p-4">
                {tab === "brand" && (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="block text-xs font-bold text-slate-600">
                        Custom OEM Brand Name
                        <input
                          value={settings.brand_name || ""}
                          onChange={(e) => setSettings({ ...settings, brand_name: e.target.value })}
                          placeholder="Aasaan"
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                        />
                      </label>
                      <label className="block text-xs font-bold text-slate-600">
                        Baseline MTTR (minutes, for ROI calc)
                        <input
                          type="number"
                          value={settings.baseline_mttr_minutes ?? 90}
                          onChange={(e) => setSettings({ ...settings, baseline_mttr_minutes: Number(e.target.value) })}
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                        />
                      </label>
                      <label className="block text-xs font-bold text-slate-600">
                        Primary Color (hex)
                        <input
                          value={settings.brand_primary_color || "#141845"}
                          onChange={(e) => setSettings({ ...settings, brand_primary_color: e.target.value })}
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono"
                        />
                      </label>
                      <label className="block text-xs font-bold text-slate-600">
                        Accent Color (hex)
                        <input
                          value={settings.brand_accent_color || "#f5820d"}
                          onChange={(e) => setSettings({ ...settings, brand_accent_color: e.target.value })}
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono"
                        />
                      </label>
                    </div>
                  </>
                )}

                {tab === "digest" && (
                  <div className="space-y-3">
                    <label className="block text-xs font-bold text-slate-600">
                      Monday Digest Recipient (email or WhatsApp +91 number)
                      <input
                        value={settings.digest_recipient || ""}
                        onChange={(e) => setSettings({ ...settings, digest_recipient: e.target.value })}
                        placeholder="owner@factory.in or +919876543210"
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      />
                    </label>
                    <pre className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-xs text-slate-800 ring-1 ring-slate-200">
                      {digestPreview || "Loading weekly preview…"}
                    </pre>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={sendDigest}
                        className="min-h-[42px] rounded-xl bg-[#f5820d] px-4 text-xs font-bold text-white"
                      >
                        Send Digest Now
                      </button>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(digestPreview)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[42px] items-center rounded-xl border border-emerald-300 bg-emerald-50 px-4 text-xs font-bold text-emerald-900"
                      >
                        Share via WhatsApp
                      </a>
                    </div>

                    <div className="space-y-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
                      <div className="text-xs font-black uppercase tracking-wide text-emerald-900">
                        Wati WhatsApp API — Quick Test
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          type="tel"
                          value={watiPhone}
                          onChange={(e) => setWatiPhone(e.target.value)}
                          placeholder="919876543210 (your WhatsApp number)"
                          className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm"
                        />
                        <label className="flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-slate-700">
                          <input
                            type="checkbox"
                            checked={watiSandbox}
                            onChange={(e) => setWatiSandbox(e.target.checked)}
                            className="h-4 w-4 accent-emerald-700"
                          />
                          Use Wati sandbox prefix (<code>sandbox:</code>)
                        </label>
                      </div>
                      <input
                        type="text"
                        value={watiText}
                        onChange={(e) => setWatiText(e.target.value)}
                        placeholder="Message text"
                        className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      />
                      <button
                        type="button"
                        onClick={sendWatiTest}
                        className="min-h-[42px] rounded-xl bg-emerald-700 px-4 text-xs font-bold text-white"
                      >
                        Send via Wati API
                      </button>
                    </div>
                  </div>
                )}

                {tab === "webhooks" && (
                  <div className="space-y-3">
                    <label className="block text-xs font-bold text-slate-600">
                      Outbound ERP / Tally / Zoho / CMMS Webhook URL
                      <input
                        value={settings.webhook_url || ""}
                        onChange={(e) => setSettings({ ...settings, webhook_url: e.target.value })}
                        placeholder="https://your-erp.example.com/webhooks/aasaan"
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm"
                      />
                    </label>
                    <label className="block text-xs font-bold text-slate-600">
                      HMAC Signing Secret
                      <input
                        value={settings.webhook_secret || ""}
                        onChange={(e) => setSettings({ ...settings, webhook_secret: e.target.value })}
                        placeholder="whsec_..."
                        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-mono"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={testWebhook}
                      className="min-h-[42px] rounded-xl border border-[#141845] px-4 text-xs font-bold text-[#141845]"
                    >
                      Send Test Ping
                    </button>
                    {deliveries.length > 0 && (
                      <div className="space-y-1 pt-2 text-xs">
                        {deliveries.slice(0, 5).map((d) => (
                          <div key={d.id} className="flex justify-between rounded bg-slate-50 px-2.5 py-1.5">
                            <span className="font-mono">{d.event_type}</span>
                            <span className={d.ok ? "text-emerald-700 font-bold" : "text-red-700 font-bold"}>
                              {d.ok ? `OK (${d.http_status})` : d.error_text || "Failed"}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="submit"
                  className="min-h-[46px] w-full rounded-xl bg-[#141845] text-sm font-bold text-white"
                >
                  Save Settings
                </button>
              </form>
            )}

            {tab === "billing" && billing && (
              <div className="space-y-3">
                <div className="card-elevated grid grid-cols-3 gap-2 rounded-2xl p-4 text-center">
                  <div>
                    <div className="text-xs font-bold text-slate-500">Current Plan</div>
                    <div className="text-lg font-black uppercase text-[#141845]">{billing.currentTier}</div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-500">Machines</div>
                    <div className="text-lg font-black text-[#141845]">{billing.usedMachines}/{billing.maxMachines}</div>
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-500">AI Calls / mo</div>
                    <div className="text-lg font-black text-[#141845]">{billing.apiUsage}/{billing.monthlyApiQuota}</div>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {billing.plans.map((p) => (
                    <div key={p.tier} className="card-elevated flex flex-col justify-between gap-3 rounded-2xl p-4">
                      <div>
                        <div className="text-sm font-black text-[#141845]">{p.name}</div>
                        <div className="mt-1 text-2xl font-black text-[#f5820d]">
                          ₹{p.priceInrMonthly.toLocaleString("en-IN")}<span className="text-xs font-semibold text-slate-500">/mo</span>
                        </div>
                        <ul className="mt-2 space-y-1 text-xs text-slate-600">
                          {p.highlights.map((h) => <li key={h}>• {h}</li>)}
                        </ul>
                      </div>
                      <button
                        type="button"
                        onClick={() => startCheckout(p.tier)}
                        className="min-h-[42px] w-full rounded-xl bg-[#141845] text-xs font-bold text-white"
                      >
                        {p.tier === billing.currentTier ? "Current Plan" : `Switch to ${p.name}`}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
