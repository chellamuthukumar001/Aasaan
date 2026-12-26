"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Loader2, Lock, ShieldCheck } from "lucide-react";

const DEMO_ACCOUNTS = [
  { label: "Tech · Murugan", code: "SHK01", pin: "2222", badge: "TA" },
  { label: "Worker · Rajesh", code: "SHK01", pin: "3333", badge: "HI" },
  { label: "Owner · Lakshmi", code: "SHK01", pin: "1111", badge: "TA" },
  { label: "Workshop 2 · Suresh", code: "VNK02", pin: "4444", badge: "VNK02" },
];

const TICKER_1 =
  "23 Indian Languages  ✦  Voice Repair Memory  ✦  Zero Hallucinated Steps  ✦  Safety First  ✦  ";
const TICKER_2 =
  "Sarvam AI Powered  ✦  Offline Voice Queue  ✦  Approved Fixes Only  ✦  ஆசான் · आसान  ✦  ";

export default function LoginPage() {
  const router = useRouter();
  const [workshopCode, setWorkshopCode] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const isReady = workshopCode.trim().length >= 2 && pin.trim().length >= 4;

  const submitLogin = async (code: string, pinVal: string) => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workshop_code: code.trim(), pin: pinVal.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Login failed.");
        setBusy(false);
        return;
      }
      if (data.user?.preferredLang) {
        try {
          localStorage.setItem("aasaan_lang", data.user.preferredLang);
        } catch {
          // ignore
        }
      }
      router.push("/");
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-white p-3 sm:p-4 lg:p-5">
      <div className="mx-auto grid min-h-[calc(100vh-1.5rem)] w-full max-w-[1600px] gap-4 sm:min-h-[calc(100vh-2rem)] lg:min-h-[calc(100vh-2.5rem)] lg:grid-cols-[1.35fr_1fr] lg:gap-5">
        {/* LEFT PANEL — Silky Warm-Alabaster Editorial Login Card */}
        <section
          className="stagger-1 relative flex flex-col items-center justify-center overflow-hidden rounded-[28px] px-6 py-10 sm:px-12 lg:px-16"
          style={{
            background:
              "radial-gradient(circle at 88% 85%, rgba(217, 198, 165, 0.42) 0%, transparent 52%), radial-gradient(circle at 12% 15%, rgba(235, 235, 238, 0.72) 0%, transparent 50%), linear-gradient(160deg, #f7f6f3 0%, #f1efe9 55%, #ece8df 100%)",
          }}
        >
          <div className="w-full max-w-[420px]">
            {/* Minimal Brand Mark + Wordmark */}
            <div className="mb-6 flex items-center justify-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="Aasaan logo"
                className="h-8 w-8 object-contain"
              />
              <span className="text-lg font-black uppercase tracking-[0.14em] text-[#10132a]">
                Aasaan
              </span>
            </div>

            {/* Clean Editorial Headline */}
            <h1 className="text-center text-3xl font-medium tracking-[-0.025em] text-[#111319] sm:text-[40px] sm:leading-[1.12]">
              Welcome to Aasaan
            </h1>
            <p className="mx-auto mt-3.5 max-w-[360px] text-center text-[14px] leading-relaxed text-[#5c5f68]">
              Preserve every workshop&apos;s repair knowledge by voice across 23
              Indian languages. Say goodbye to lost know-how.
            </p>

            {/* Signature Pill Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitLogin(workshopCode, pin);
              }}
              className="mt-8 space-y-3.5"
            >
              {/* Workshop Code Pill Input (Icon + Hairline Divider + Field) */}
              <div className="group flex h-[54px] w-full items-center rounded-full border border-black/[0.06] bg-white shadow-[0_6px_22px_-12px_rgba(16,19,42,0.12)] transition focus-within:border-black/25 focus-within:ring-4 focus-within:ring-black/[0.04]">
                <span className="flex h-full w-14 shrink-0 items-center justify-center border-r border-slate-200/80 text-slate-600 transition group-focus-within:text-[#111319]">
                  <Building2 className="h-[18px] w-[18px]" strokeWidth={1.75} />
                </span>
                <input
                  id="workshop_code"
                  type="text"
                  required
                  autoCapitalize="characters"
                  placeholder="Workshop code (e.g. SHK01)"
                  value={workshopCode}
                  onChange={(e) => setWorkshopCode(e.target.value.toUpperCase())}
                  className="h-full min-w-0 flex-1 rounded-r-full bg-transparent px-4 text-[14px] font-medium text-[#111319] placeholder:text-slate-400 focus:outline-none"
                />
              </div>

              {/* PIN Pill Input (Icon + Hairline Divider + Field) */}
              <div className="group flex h-[54px] w-full items-center rounded-full border border-black/[0.06] bg-white shadow-[0_6px_22px_-12px_rgba(16,19,42,0.12)] transition focus-within:border-black/25 focus-within:ring-4 focus-within:ring-black/[0.04]">
                <span className="flex h-full w-14 shrink-0 items-center justify-center border-r border-slate-200/80 text-slate-600 transition group-focus-within:text-[#111319]">
                  <Lock className="h-[18px] w-[18px]" strokeWidth={1.75} />
                </span>
                <input
                  id="pin"
                  type="password"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  placeholder="4-digit PIN"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                  className="h-full min-w-0 flex-1 rounded-r-full bg-transparent px-4 text-[14px] font-medium tracking-[0.25em] text-[#111319] placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none"
                />
              </div>

              {error && (
                <div className="rounded-2xl border border-red-200 bg-red-50/90 px-4 py-2.5 text-center text-xs font-semibold text-red-700">
                  {error}
                </div>
              )}

              {/* Slate → Obsidian Animated Sign In Pill */}
              <button
                type="submit"
                disabled={busy}
                className={`btn-shimmer flex h-[54px] w-full items-center justify-center gap-2 rounded-full text-[15px] font-medium text-white shadow-sm transition-all duration-300 active:scale-[0.985] disabled:opacity-60 ${
                  isReady
                    ? "bg-[#0c0d14] shadow-[0_14px_30px_-12px_rgba(12,13,20,0.55)] hover:bg-[#1a1d2b]"
                    : "bg-[#9e9fa3] hover:bg-[#828489]"
                }`}
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                Sign In
              </button>
            </form>

            {/* Hairline Divider */}
            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-black/[0.08]" />
              <span className="text-[11px] font-medium text-slate-400">
                Sample quick login
              </span>
              <div className="h-px flex-1 bg-black/[0.08]" />
            </div>

            {/* White Pill Quick-Login Buttons (Matching Google Pill Style) */}
            <div className="grid grid-cols-2 gap-2.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={`${acc.code}-${acc.pin}`}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setWorkshopCode(acc.code);
                    setPin(acc.pin);
                    submitLogin(acc.code, acc.pin);
                  }}
                  className="flex h-[46px] items-center justify-between gap-2 rounded-full border border-black/[0.06] bg-white px-4 text-left shadow-[0_4px_14px_-10px_rgba(16,19,42,0.16)] transition hover:-translate-y-0.5 hover:border-black/20 hover:shadow-md active:scale-[0.98]"
                >
                  <span className="truncate text-[12px] font-semibold text-[#111319]">
                    {acc.label}
                  </span>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[9px] font-bold text-slate-600">
                    {acc.badge}
                  </span>
                </button>
              ))}
            </div>

            {/* Subtle Footer Line */}
            <div className="mt-6 flex items-center justify-center gap-2 text-[12px] text-[#5c5f68]">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                Isolated workshops
              </span>
              <span>·</span>
              <button
                type="button"
                onClick={() => {
                  try {
                    sessionStorage.removeItem("aasaan_splash_v3_seen");
                  } catch {
                    // ignore
                  }
                  window.location.reload();
                }}
                className="font-semibold text-[#111319] underline-offset-4 hover:underline"
              >
                Replay Intro
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT PANEL — Editorial Bronze Sculpture over Glossy Liquid Silver + Animated Ticker Ribbons */}
        <section className="stagger-2 relative min-h-[280px] overflow-hidden rounded-[28px] bg-[#1a1c20] shadow-xl lg:min-h-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/login-hero-art.jpg"
            alt="Bronze studio microphone over interlocking workshop gears and liquid silver waves"
            className="animate-ken-burns h-full w-full object-cover object-center"
          />

          {/* Subtle top/bottom vignette for ribbon legibility */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/10"
          />

          {/* Two Angled Frosted Marquee Ticker Ribbons */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-[-12%] bottom-[12%] space-y-3 sm:bottom-[14%]"
          >
            <div className="rotate-[-4deg] overflow-hidden border-y border-white/40 bg-white/85 py-2 shadow-lg backdrop-blur-md">
              <div className="animate-marquee-left text-[13px] font-medium tracking-wide text-[#111319] sm:text-sm">
                <span className="whitespace-nowrap">{TICKER_1.repeat(4)}</span>
                <span className="whitespace-nowrap">{TICKER_1.repeat(4)}</span>
              </div>
            </div>
            <div className="rotate-[3deg] overflow-hidden border-y border-white/35 bg-white/82 py-2 shadow-lg backdrop-blur-md">
              <div className="animate-marquee-right text-[13px] font-medium tracking-wide text-[#111319] sm:text-sm">
                <span className="whitespace-nowrap">{TICKER_2.repeat(4)}</span>
                <span className="whitespace-nowrap">{TICKER_2.repeat(4)}</span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
