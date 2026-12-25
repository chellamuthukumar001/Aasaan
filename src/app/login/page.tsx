"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, ShieldCheck } from "lucide-react";

const DEMO_ACCOUNTS = [
  { label: "Tech · தமிழ்", code: "SHK01", pin: "2222", sub: "Murugan" },
  { label: "Worker · हिन्दी", code: "SHK01", pin: "3333", sub: "Rajesh" },
  { label: "Owner · தமிழ்", code: "SHK01", pin: "1111", sub: "Lakshmi" },
  { label: "Workshop 2 (Isolation)", code: "VNK02", pin: "4444", sub: "Suresh" },
];

export default function LoginPage() {
  const router = useRouter();
  const [workshopCode, setWorkshopCode] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
    <div className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center px-5 py-8">
      {/* Brand Hero with real Aasaan Logo */}
      <div className="hero-brand relative mb-5 overflow-hidden rounded-[2rem] px-6 pb-7 pt-8 text-center text-white shadow-xl">
        <div className="pointer-events-none absolute -top-12 left-1/2 h-44 w-44 -translate-x-1/2 rounded-full bg-[#f5820d]/25 blur-3xl" />
        <div className="relative mx-auto mb-4 flex h-24 w-24 items-center justify-center rounded-full bg-white p-2.5 shadow-lg ring-4 ring-[#f5820d]/80">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.png"
            alt="Aasaan logo"
            className="h-full w-full object-contain"
          />
        </div>
        <h1 className="relative text-3xl font-black tracking-tight">
          ஆசான் · आसान · Aasaan
        </h1>
        <p className="relative mt-1.5 text-xs font-bold uppercase tracking-[0.2em] text-[#f5b05a]">
          Workshop Voice Intelligence
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitLogin(workshopCode, pin);
        }}
        className="card-elevated space-y-4 rounded-[2rem] p-6"
      >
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
            className="min-h-[54px] w-full rounded-2xl border border-[#141845]/15 bg-[#f9f8f5] px-4 text-base font-black uppercase tracking-wider text-[#141845] placeholder:font-medium placeholder:tracking-normal placeholder:text-slate-400 focus:border-[#f5820d] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#f5820d]/15"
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
            className="min-h-[54px] w-full rounded-2xl border border-[#141845]/15 bg-[#f9f8f5] px-4 text-lg font-black tracking-[0.4em] text-[#141845] placeholder:text-base placeholder:font-medium placeholder:tracking-normal placeholder:text-slate-400 focus:border-[#f5820d] focus:bg-white focus:outline-none focus:ring-4 focus:ring-[#f5820d]/15"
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
          className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-[#141845] text-base font-black text-white shadow-lg shadow-[#141845]/25 transition hover:bg-[#0e1138] active:scale-[0.98] disabled:opacity-60"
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
                sessionStorage.removeItem("aasaan_splash_v2_seen");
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
      <div className="mt-5 rounded-3xl border border-dashed border-[#f5820d]/50 bg-[#fff4e6]/80 p-4">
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
              className="rounded-2xl border border-amber-200 bg-white px-3 py-2.5 text-left shadow-sm transition hover:border-[#f5820d] active:scale-[0.98]"
            >
              <div className="text-xs font-black text-[#141845]">
                {acc.label}
              </div>
              <div className="text-[11px] font-semibold text-slate-500">
                {acc.sub} · {acc.code} / {acc.pin}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
