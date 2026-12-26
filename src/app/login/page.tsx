"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Globe,
  Loader2,
  Mic,
  Play,
  ShieldCheck,
} from "lucide-react";

const DEMO_ACCOUNTS = [
  { label: "Murugan", role: "Tech · TA", code: "SHK01", pin: "2222" },
  { label: "Rajesh", role: "Worker · HI", code: "SHK01", pin: "3333" },
  { label: "Lakshmi", role: "Owner · TA", code: "SHK01", pin: "1111" },
  { label: "Suresh", role: "VNK02 · Iso", code: "VNK02", pin: "4444" },
];

const HERO_PHRASES = [
  { main: "ஆசான் · आसान", sub: "23 Indian languages" },
  { main: "Speak a fix once.", sub: "Preserved forever" },
  { main: "Ask in your tongue.", sub: "Zero hallucinated steps" },
  { main: "Safety first, always.", sub: "Owner-approved memory" },
];

const FLOAT_CHIPS = [
  {
    text: "தமிழ்",
    sub: "ஆசான்",
    pos: "left-0 top-6 sm:left-4",
    anim: "animate-bob-a",
  },
  {
    text: "हिन्दी",
    sub: "आसान",
    pos: "right-0 top-10 sm:right-2",
    anim: "animate-bob-b",
  },
  {
    text: "తెలుగు",
    sub: "ఆసాన్",
    pos: "left-2 bottom-8 sm:left-6",
    anim: "animate-bob-b",
  },
  {
    text: "বাংলা",
    sub: "আসান",
    pos: "right-2 bottom-4 sm:right-6",
    anim: "animate-bob-a",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [workshopCode, setWorkshopCode] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [phraseIdx, setPhraseIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setPhraseIdx((i) => (i + 1) % HERO_PHRASES.length);
    }, 2600);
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

  const activePhrase = HERO_PHRASES[phraseIdx];

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-4 py-8 sm:px-6 lg:px-12">
      <div className="relative z-10 grid w-full max-w-5xl items-center gap-8 lg:grid-cols-[1.08fr_0.92fr] lg:gap-14">
        {/* Light-Studio Orbital Voice Centerpiece */}
        <section className="stagger-1 flex flex-col items-center text-center lg:items-start lg:text-left">
          {/* Orbital Logo Stage */}
          <div className="relative mx-auto flex h-64 w-64 items-center justify-center sm:h-72 sm:w-72 lg:mx-0">
            {/* Soft warm studio glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-10 rounded-full bg-gradient-to-tr from-[#f5820d]/16 via-white/0 to-[#141845]/12 blur-2xl"
            />

            {/* Precision Counter-Rotating Orbital Rings */}
            <svg
              aria-hidden="true"
              viewBox="0 0 280 280"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <g className="animate-orbit-cw">
                <circle
                  cx="140"
                  cy="140"
                  r="122"
                  fill="none"
                  stroke="#141845"
                  strokeOpacity="0.14"
                  strokeWidth="1.2"
                  strokeDasharray="6 10"
                />
                <circle cx="140" cy="18" r="4" fill="#f5820d" />
                <circle cx="262" cy="140" r="3" fill="#141845" fillOpacity="0.45" />
              </g>
              <g className="animate-orbit-ccw">
                <circle
                  cx="140"
                  cy="140"
                  r="94"
                  fill="none"
                  stroke="#f5820d"
                  strokeOpacity="0.28"
                  strokeWidth="1.3"
                  strokeDasharray="2 9"
                />
                <circle cx="140" cy="46" r="3.5" fill="#059669" />
              </g>
              <circle
                cx="140"
                cy="140"
                r="66"
                fill="none"
                stroke="#141845"
                strokeOpacity="0.08"
                strokeWidth="1"
              />
            </svg>

            {/* Floating Regional Language Pills */}
            {FLOAT_CHIPS.map((chip) => (
              <div
                key={chip.text}
                className={`${chip.pos} ${chip.anim} absolute rounded-2xl border border-[#141845]/10 bg-white/92 px-3 py-1.5 text-left shadow-md shadow-[#141845]/8 backdrop-blur`}
              >
                <div className="text-[11px] font-black leading-tight text-[#141845]">
                  {chip.text}
                </div>
                <div className="text-[9px] font-bold text-[#f5820d]">
                  {chip.sub}
                </div>
              </div>
            ))}

            {/* Center Porcelain Emblem */}
            <div className="animate-float-slow relative flex h-24 w-24 items-center justify-center rounded-full border border-[#141845]/10 bg-white p-2.5 shadow-[0_18px_45px_-14px_rgba(20,24,69,0.28)] sm:h-28 sm:w-28">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="Aasaan logo"
                className="h-full w-full object-contain"
              />
            </div>
          </div>

          {/* Animated Cycling Headline */}
          <div className="mt-2 min-h-[70px] w-full max-w-md lg:min-h-[84px]">
            <h1
              key={activePhrase.main}
              className="animate-script-fade text-3xl font-black tracking-tight text-[#141845] sm:text-4xl"
            >
              {activePhrase.main}
            </h1>
            <p className="mt-1 text-xs font-extrabold uppercase tracking-[0.22em] text-[#f5820d]">
              {activePhrase.sub}
            </p>
          </div>

          {/* Animated Traveling Voice Ribbon */}
          <svg
            aria-hidden="true"
            viewBox="0 0 360 28"
            className="mt-1 h-7 w-full max-w-sm overflow-visible"
          >
            <path
              d="M0 14 Q30 2, 60 14 T120 14 T180 14 T240 14 T300 14 T360 14"
              fill="none"
              stroke="#141845"
              strokeOpacity="0.14"
              strokeWidth="1.5"
            />
            <path
              d="M0 14 Q30 2, 60 14 T120 14 T180 14 T240 14 T300 14 T360 14"
              fill="none"
              stroke="#f5820d"
              strokeWidth="2.2"
              strokeLinecap="round"
              className="animate-wave-dash"
            />
          </svg>

          {/* Compact Minimal Capability Row (Desktop) */}
          <div className="mt-4 hidden flex-wrap items-center gap-4 text-xs font-bold text-slate-600 lg:flex">
            <span className="inline-flex items-center gap-1.5">
              <Globe className="h-4 w-4 text-[#f5820d]" />
              23 Indian Languages
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Mic className="h-4 w-4 text-[#141845]" />
              Offline Voice
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Verified Only
            </span>
          </div>
        </section>

        {/* Crisp Floating Porcelain Login Sheet */}
        <section className="stagger-2 w-full max-w-md justify-self-center lg:justify-self-end">
          <div className="card-elevated rounded-[2rem] p-6 sm:p-8">
            <div className="mb-6 flex items-start justify-between gap-3">
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#f5820d]">
                  Workshop Access
                </div>
                <h2 className="mt-1 text-2xl font-black tracking-tight text-[#141845]">
                  Welcome back
                </h2>
              </div>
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
                title="Replay intro animation"
                className="inline-flex items-center gap-1 rounded-full border border-[#141845]/12 bg-white px-2.5 py-1 text-[10px] font-extrabold text-[#141845] transition hover:border-[#f5820d] hover:text-[#f5820d]"
              >
                <Play className="h-3 w-3" />
                Intro
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitLogin(workshopCode, pin);
              }}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="workshop_code"
                  className="mb-1.5 block text-[11px] font-black uppercase tracking-wider text-slate-500"
                >
                  Workshop Code
                </label>
                <input
                  id="workshop_code"
                  type="text"
                  required
                  autoCapitalize="characters"
                  placeholder="SHK01"
                  value={workshopCode}
                  onChange={(e) => setWorkshopCode(e.target.value.toUpperCase())}
                  className="min-h-[54px] w-full rounded-2xl border border-[#141845]/14 bg-[#fbfaf7] px-4 text-base font-black uppercase tracking-[0.18em] text-[#141845] placeholder:font-medium placeholder:tracking-normal placeholder:text-slate-400 transition focus:border-[#141845] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#141845]/8"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="pin"
                    className="text-[11px] font-black uppercase tracking-wider text-slate-500"
                  >
                    4-Digit PIN
                  </label>
                  {/* Animated live PIN indicator dots */}
                  <div className="flex items-center gap-1.5" aria-hidden="true">
                    {[0, 1, 2, 3].map((i) => (
                      <span
                        key={i}
                        className={`h-2 w-2 rounded-full transition-all duration-200 ${
                          pin.length > i
                            ? "scale-110 bg-[#f5820d]"
                            : "bg-slate-200"
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <input
                  id="pin"
                  type="password"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  placeholder="••••"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                  className="min-h-[54px] w-full rounded-2xl border border-[#141845]/14 bg-[#fbfaf7] px-4 text-xl font-black tracking-[0.55em] text-[#141845] placeholder:text-slate-300 transition focus:border-[#141845] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#141845]/8"
                />
              </div>

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-red-700">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="btn-shimmer group flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-[#141845] text-sm font-black tracking-wide text-white shadow-lg shadow-[#141845]/20 transition hover:bg-[#0e1138] active:scale-[0.98] disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#f5820d]" />
                ) : (
                  <>
                    Enter Workshop
                    <ArrowRight className="h-4 w-4 text-[#f5820d] transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </form>

            {/* Clean Hairline Divider + Subtle Quick Demo Access */}
            <div className="mt-6 border-t border-[#141845]/8 pt-4">
              <div className="mb-2.5 flex items-center justify-between text-[10px] font-black uppercase tracking-widest text-slate-400">
                <span>Sample Quick Login</span>
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <ShieldCheck className="h-3 w-3" />
                  Isolated
                </span>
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
                    className="rounded-xl border border-[#141845]/10 bg-[#fbfaf7] px-3 py-2 text-left transition hover:border-[#f5820d]/60 hover:bg-white active:scale-[0.98]"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-black text-[#141845]">
                        {acc.label}
                      </span>
                      <span className="font-mono text-[9px] font-bold text-slate-400">
                        {acc.pin}
                      </span>
                    </div>
                    <div className="text-[10px] font-semibold text-slate-500">
                      {acc.role}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
