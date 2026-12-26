"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Globe,
  KeyRound,
  Loader2,
  Mic,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const DEMO_ACCOUNTS = [
  { label: "Tech · தமிழ்", code: "SHK01", pin: "2222", sub: "Murugan" },
  { label: "Worker · हिन्दी", code: "SHK01", pin: "3333", sub: "Rajesh" },
  { label: "Owner · தமிழ்", code: "SHK01", pin: "1111", sub: "Lakshmi" },
  { label: "Workshop 2", code: "VNK02", pin: "4444", sub: "Suresh · Isolation" },
];

const ROTATING_SCRIPTS = [
  { word: "ஆசான்", lang: "Tamil" },
  { word: "आसान", lang: "Hindi" },
  { word: "ఆసాన్", lang: "Telugu" },
  { word: "ಆಸಾನ್", lang: "Kannada" },
  { word: "ആശാൻ", lang: "Malayalam" },
  { word: "আসান", lang: "Bengali" },
  { word: "આસાન", lang: "Gujarati" },
  { word: "ਆਸਾਨ", lang: "Punjabi" },
  { word: "ଆସାନ", lang: "Odia" },
  { word: "آسان", lang: "Urdu" },
  { word: "Aasaan", lang: "English" },
];

const WAVE_HEIGHTS = [0.45, 0.78, 1, 0.65, 0.92, 0.55, 0.85, 0.4];

export default function LoginPage() {
  const router = useRouter();
  const [workshopCode, setWorkshopCode] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [scriptIdx, setScriptIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setScriptIdx((i) => (i + 1) % ROTATING_SCRIPTS.length);
    }, 2200);
    return () => clearInterval(id);
  }, []);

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

  const activeScript = ROTATING_SCRIPTS[scriptIdx];

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-4 py-8 lg:px-10">
      {/* Subtle animated ambient orbs spanning the full screen */}
      <div
        aria-hidden="true"
        className="animate-orb pointer-events-none fixed -left-24 -top-24 h-80 w-80 rounded-full bg-[#f5820d]/18 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="animate-orb-delayed pointer-events-none fixed -bottom-28 -right-24 h-96 w-96 rounded-full bg-[#141845]/16 blur-3xl"
      />

      {/* Full-Screen Responsive Split Layout (Desktop) / Stacked (Mobile) */}
      <div className="relative z-10 grid w-full max-w-5xl items-center gap-6 lg:grid-cols-[1.08fr_0.92fr] lg:gap-10">
        {/* Animated Brand Showcase Panel */}
        <section className="hero-brand stagger-1 relative overflow-hidden rounded-[2rem] px-6 py-8 text-center text-white shadow-2xl shadow-[#141845]/30 lg:p-10 lg:text-left">
          <div className="animate-orb pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-[#f5820d]/25 blur-3xl" />
          <div className="animate-orb-delayed pointer-events-none absolute -bottom-16 -left-12 h-52 w-52 rounded-full bg-emerald-400/15 blur-3xl" />

          {/* Floating Logo with Spinning Conic Halo */}
          <div className="animate-float-slow relative mx-auto mb-5 flex h-28 w-28 items-center justify-center lg:mx-0">
            <div
              aria-hidden="true"
              className="animate-halo-spin absolute inset-0 rounded-full bg-[conic-gradient(from_0deg,#f5820d,transparent_40%,#10b981,transparent_80%,#f5820d)] p-[3px]"
            >
              <div className="h-full w-full rounded-full bg-[#141845]" />
            </div>
            <div className="relative flex h-[96px] w-[96px] items-center justify-center rounded-full bg-white p-2.5 shadow-xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="Aasaan logo"
                className="h-full w-full object-contain"
              />
            </div>
          </div>

          {/* Rotating Multi-Script Animated Wordmark */}
          <div className="relative min-h-[54px]">
            <h1
              key={activeScript.word}
              className="animate-script-fade text-3xl font-black tracking-tight sm:text-4xl lg:text-5xl"
            >
              {activeScript.word}
            </h1>
          </div>
          <p className="relative mt-1 flex items-center justify-center gap-2 text-xs font-extrabold uppercase tracking-[0.2em] text-[#f5b05a] lg:justify-start">
            <Sparkles className="h-3.5 w-3.5" />
            Workshop Voice Intelligence · {activeScript.lang}
          </p>

          {/* Animated Live Equalizer Bars */}
          <div
            aria-hidden="true"
            className="relative mt-5 flex h-8 items-center justify-center gap-1.5 lg:justify-start"
          >
            {WAVE_HEIGHTS.map((h, idx) => (
              <span
                key={idx}
                className="wave-bar block w-1.5 rounded-full bg-gradient-to-t from-[#f5820d] to-amber-300"
                style={{
                  height: `${Math.round(h * 30)}px`,
                  animationDelay: `${idx * 0.12}s`,
                }}
              />
            ))}
            <span className="ml-2 text-[11px] font-semibold text-indigo-100/80">
              Speak in any Indian language
            </span>
          </div>

          <p className="relative mt-5 hidden text-sm leading-relaxed text-indigo-100/85 lg:block">
            Save decades of technician know-how in 30 seconds by voice. Workers
            ask in their own language and hear owner-approved fixes with zero
            hallucinated steps and safety warnings spoken first.
          </p>

          {/* Desktop Capability Pills */}
          <div className="relative mt-6 hidden flex-wrap gap-2 lg:flex">
            {[
              { icon: Globe, text: "23 Indian Languages" },
              { icon: Mic, text: "Offline Voice Queue" },
              { icon: ShieldCheck, text: "Approved-Only Matching" },
            ].map(({ icon: Icon, text }) => (
              <span
                key={text}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white ring-1 ring-white/15 backdrop-blur"
              >
                <Icon className="h-3.5 w-3.5 text-[#f5820d]" />
                {text}
              </span>
            ))}
          </div>
        </section>

        {/* Glass Login Card + Quick Demo Panel */}
        <section className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitLogin(workshopCode, pin);
            }}
            className="card-elevated stagger-2 space-y-4 rounded-[2rem] p-6 lg:p-7"
          >
            <div>
              <h2 className="text-xl font-black tracking-tight text-[#141845]">
                Sign in to your workshop
              </h2>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                Enter your workshop code and 4-digit PIN to continue.
              </p>
            </div>

            <div>
              <label
                htmlFor="workshop_code"
                className="mb-1.5 block text-[11px] font-black uppercase tracking-wider text-[#141845]/70"
              >
                Workshop Code
              </label>
              <input
                id="workshop_code"
                type="text"
                required
                autoCapitalize="characters"
                placeholder="e.g. SHK01"
                value={workshopCode}
                onChange={(e) => setWorkshopCode(e.target.value.toUpperCase())}
                className="min-h-[54px] w-full rounded-2xl border border-[#141845]/15 bg-white/90 px-4 text-base font-black uppercase tracking-wider text-[#141845] placeholder:font-medium placeholder:tracking-normal placeholder:text-slate-400 transition focus:border-[#f5820d] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#f5820d]/15"
              />
            </div>

            <div>
              <label
                htmlFor="pin"
                className="mb-1.5 block text-[11px] font-black uppercase tracking-wider text-[#141845]/70"
              >
                PIN
              </label>
              <input
                id="pin"
                type="password"
                inputMode="numeric"
                required
                maxLength={6}
                placeholder="4-digit PIN"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                className="min-h-[54px] w-full rounded-2xl border border-[#141845]/15 bg-white/90 px-4 text-lg font-black tracking-[0.4em] text-[#141845] placeholder:text-base placeholder:font-medium placeholder:tracking-normal placeholder:text-slate-400 transition focus:border-[#f5820d] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#f5820d]/15"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="btn-shimmer flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-[#141845] text-base font-black text-white shadow-lg shadow-[#141845]/25 transition hover:bg-[#0e1138] active:scale-[0.98] disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-5 w-5 animate-spin text-[#f5820d]" />
              ) : (
                <KeyRound className="h-5 w-5 text-[#f5820d]" />
              )}
              Sign In
            </button>

            <div className="flex items-center justify-center gap-3 pt-1 text-[11px] font-semibold text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                Strict workshop isolation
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
                className="font-bold text-[#f5820d] hover:underline"
              >
                Replay Intro
              </button>
            </div>
          </form>

          {/* Clearly labelled sample demo quick-login buttons */}
          <div className="stagger-3 rounded-3xl border border-dashed border-[#f5820d]/50 bg-[#fff4e6]/85 p-4 backdrop-blur-md">
            <div className="mb-2.5 text-[10px] font-black uppercase tracking-widest text-amber-900">
              Sample Data — Quick Demo Login
            </div>
            <div className="grid grid-cols-2 gap-2">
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
                  className="rounded-2xl border border-amber-200/90 bg-white/95 px-3 py-2.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#f5820d] active:scale-[0.98]"
                >
                  <div className="text-xs font-black text-[#141845]">
                    {acc.label}
                  </div>
                  <div className="text-[11px] font-semibold text-slate-500">
                    {acc.sub} · {acc.code}/{acc.pin}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
