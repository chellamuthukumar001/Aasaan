"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Loader2, ShieldCheck, Wrench } from "lucide-react";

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
    <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col justify-center bg-[#f7f6f2] px-5 py-10">
      <div className="mb-8 text-center">
        <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#1e3a5f] text-white shadow-md">
          <Wrench className="h-8 w-8" />
        </div>
        <h1 className="text-3xl font-black tracking-tight text-slate-900">
          ஆசான் · आसान · Aasaan
        </h1>
        <p className="mt-1 text-sm font-medium text-slate-600">
          Save & share workshop repair knowledge by voice
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitLogin(workshopCode, pin);
        }}
        className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <label
            htmlFor="workshop_code"
            className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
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
            className="min-h-[52px] w-full rounded-2xl border border-slate-300 px-4 text-base font-bold uppercase tracking-wider text-slate-900 placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-[#1e3a5f] focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="pin"
            className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600"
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
            className="min-h-[52px] w-full rounded-2xl border border-slate-300 px-4 text-lg font-bold tracking-[0.35em] text-slate-900 placeholder:text-base placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 focus:border-[#1e3a5f] focus:outline-none"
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
          className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-[#1e3a5f] text-base font-extrabold text-white shadow-sm transition hover:bg-[#152b47] active:scale-[0.98] disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <KeyRound className="h-5 w-5" />
          )}
          Sign In
        </button>

        <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] font-medium text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          Each workshop&apos;s data is strictly isolated on the server.
        </div>
      </form>

      {/* Clearly labelled sample demo quick-login buttons */}
      <div className="mt-6 rounded-2xl border border-dashed border-amber-300 bg-amber-50/70 p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
            Sample Data — Quick Demo Login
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
              className="rounded-xl border border-amber-200 bg-white px-3 py-2 text-left transition hover:border-amber-400 active:scale-[0.98]"
            >
              <div className="text-xs font-extrabold text-slate-900">
                {acc.label}
              </div>
              <div className="text-[11px] font-medium text-slate-500">
                {acc.sub} · {acc.code} / {acc.pin}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
