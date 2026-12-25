<div align="center">

<img src="public/logo.png" alt="Aasaan Logo" width="170" />

# ஆசான் · आसान · Aasaan

**Preserve every workshop's repair knowledge by voice — across languages, with zero hallucinated steps.**

A technician records a fix in **Tamil**. A worker later describes the same fault in **Hindi** and hears the **owner-approved** fix spoken back in Hindi — with the verbatim Tamil transcript, original voice clip, and safety warning attached.

![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_+_Storage-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![Sarvam AI](https://img.shields.io/badge/Sarvam_AI-Saaras_v4_|_105B_|_Mayura_|_Bulbul_v4-141845?style=flat-square)
![Beta Lab](https://img.shields.io/badge/Sarvam_Beta_Lab-Live_Telemetry-F5820D?style=flat-square)

[Quick Start](#quick-start) · [Features](#features) · [How It Works](#how-it-works) · [Live Benchmarks](#live-sarvam-benchmarks) · [Beta Lab](#sarvam-beta-lab-beta) · [Security](#safety-privacy--isolation) · [Deploy](#deploy-to-vercel)

</div>

---

> **⚠️ Safety First:** Every repair answer visually displays **"Isolate power before any repair"** and speaks the localized safety warning *before* reading any repair step. When no approved match is confident, Aasaan strictly replies: **`No past fix found, call a technician.`**

---

## Brand Intro Animation

<div align="center">

<a href="public/aasaan-loading.mp4">
  <img src="public/aasaan-loading-poster.png" alt="Aasaan 5-second Tamil Kolam loading animation" width="320" />
</a>

<sub><b>5-second Tamil-inspired pure-white intro animation</b> (<code>public/aasaan-loading.mp4</code> · 900×900 · 30 fps · H.264): Sikku Kolam mandala → sunrise Dravidian gopuram with kalasam glints → meshing gear → lotus-petal sound ripples → amber wrench sweep → brand lockup.</sub>

</div>

---

## Features

On Indian factory floors, decades of troubleshooting wisdom live inside a few senior technicians' heads — often spoken in Tamil, Kannada, Telugu, or code-mixed "Tanglish" — while operators on the next shift speak Hindi or another language. **Aasaan turns a 30-second voice note into a verified, cross-lingual workshop operating system:**

| Capability | What Aasaan Does |
| :--- | :--- |
| **Voice Capture (30 s)** | Records Tanglish/Hinglish/English speech with consent gate, live mic energy meter, silence/noise warnings, and strict extraction (`null` for anything unspoken) |
| **Approved-Only Matching** | Searches *only* owner-approved repairs for the **exact same workshop and machine** (max 3 results with record IDs like `FIX-1001`) |
| **Cross-Lingual Playback** | Translates colloquial shop-floor Tamil → Hindi via **Mayura v1** and speaks it with **Bulbul v4 Flash** (cached per record & language), alongside original Tamil audio |
| **Repeat Fault Warnings** | Flags any machine that hits the **same problem 3+ times in 30 days** on both Home and `/insights` with linked record IDs |
| **Spare Parts & Stock** | Tracks every part used across repairs (usage count + machines) with live **In Stock / Out of Stock** toggles, quantity steppers, search, and filters |
| **Expert Gap Report** | Surfaces machines where **only 1 technician** knows how to perform repairs (`1 Expert Only` risk badge) with direct cross-training links |
| **Offline Recording Queue** | Multi-clip IndexedDB queue: tap **Save Offline** without Wi-Fi/mobile signal, then process notes one by one or **Process All** when back online |
| **Downtime Cost Estimator** | Estimates money lost per machine from recorded downtime minutes and the owner's editable **`₹/hr` hourly rate** |
| **Training Mode** | New workers practise with real approved past faults — speak or type what they would check *first* — and get grounded **Sarvam-105B** scoring, safety-lockout checks, and the approved fix reveal |
| **Closed-Loop Escalation** | Unknown faults can be flagged as **Open Faults** in one tap; when a technician records the fix later, the fault resolves automatically |
| **Printable QR Stickers** | `/machines` generates branded `@media print` QR stickers deep-linking straight to `/ask?m=<qr_id>` |

---

## How It Works

```mermaid
flowchart LR
    subgraph Record["1 · Capture (Technician · Tamil)"]
        A["Consent + 30s Mic<br/>(or Save Offline)"] --> B["Saaras v4 STT<br/>codemix + keyterms"]
        B --> C["Sarvam-105B<br/>Strict JSON + Zod"]
        C --> D["Technician Confirms"]
        D --> E[("Supabase Postgres<br/>+ Private Audio")]
    end

    subgraph Ops["2 · Verify & Operate (Owner)"]
        E --> F["Owner Approval Queue<br/>Play Original Audio"]
        F -->|Approved| G["Live Knowledge Base"]
        G --> O["Insights · Repeat Alerts<br/>Expert Gaps · Downtime Cost<br/>Spare Parts · Training Mode"]
    end

    subgraph Ask["3 · Resolve (Worker · Hindi)"]
        H["Scan QR / Select Machine<br/>Voice or Typed Query"] --> I["Sarvam-105B Matcher<br/>Approved-Only · Max 3"]
        G --> I
        I -->|Confident Match| J["Mayura v1 Translate<br/>ta-IN → hi-IN (cached)"]
        J --> K["Bulbul v4 Flash TTS<br/>Safety Warning First"]
        K --> L["Hindi Audio + Original Tamil"]
        I -->|Uncertain / Empty| M["No past fix found,<br/>call a technician.<br/>+ Flag Open Fault"]
    end
```

---

## Live Sarvam Benchmarks

Verified end-to-end across all four production Sarvam AI endpoints (`0` failures, `0` fallbacks, live keys configured server-side):

| Pipeline Step | Model | Latency | Output Summary | Sample `request_id` |
| :--- | :--- | ---: | :--- | :--- |
| Tamil TTS | `bulbul:v4-flash` (`shubh_enhi_ads`) | **1,678 ms** | 200 KB MP3 | `20261225_79dc76c1-23af-4efa-b35b-4ad37c5db5a7` |
| Tamil STT (`codemix` + 30 `keyterms`) | `saaras:v4` | **880 ms** | Clean Tanglish (`CNC Spindle Mill`, `coolant filter`, `6205 bearing`) | `20261225_7f65be5b-d8e8-4952-99d3-610c427259d5` |
| Strict Extraction | `sarvam-105b` | **262 ms** | Valid Zod JSON on attempt 1 (`downtime_minutes: 45`) | `20261225_84de8534-013d-4a4d-9b3f-477a1f2fbcdf` |
| Cross-Lingual Match HIT (`hi → ta`) | `sarvam-105b` | **256 ms** | Matched `FIX-1001` (`high` confidence) | `20261225_d315d1ca-ec65-4571-9f9e-5e3ce18d277a` |
| Unknown Fault Abstention | `sarvam-105b` | **178 ms** | `matches: [], uncertain: true` | `20261225_a79ff2da-62dc-468c-80fd-4eefcad47a40` |
| Colloquial Translate (`ta → hi`) | `mayura:v1` | **1,431 ms** | `"Power off करो, filter clean करो, 6205 bearing replace करो, और grease लगाओ"` | `20261225_7f15c431-4729-4a36-9dbd-8536588688be` |
| Hindi TTS | `bulbul:v4-flash` (`aparna_hi_customer`) | **1,012 ms** | 137 KB MP3 | `20261225_0eca502b-366e-4348-8ce8-40d41fd6a8cb` |

<details>
<summary><b>🔬 Real Beta Findings Discovered on <code>sarvam-105b</code> (click to expand)</b></summary>

1. **JSON-echo mitigation:** Passing `JSON.stringify({...})` as the `user` message alongside `response_format: { type: "json_object" }` caused `sarvam-105b` to echo the input JSON verbatim (`20261225_b15918d7-6534-4f57-bc13-46e8737dd8f1`, `20261225_977b6733-82d6-4bb9-84aa-340365250612`). Switching the `user` turn to labeled prose eliminated the echo completely.
2. **Cross-lingual recall scratchpad:** With `reasoning_tokens: 0`, asking directly for match JSON produced false negatives on Hindi → Tamil pairs (`20261225_c7316f1f-e466-4dee-b446-f11e806764ff`). Adding a `query_english` key *first* in the output schema restored accurate cross-lingual matching while keeping strict abstention on unrelated faults.
3. **Full reproducible report:** See [BETA_REPORT.md](BETA_REPORT.md) for the complete stress-test matrix and DX notes.

</details>

---

## Sarvam Beta Lab (`/beta`)

Built-in observability console for Technicians & Owners testing Sarvam models on real workshop audio:

- **Active Model Strip:** Swap any early-access checkpoint (`SARVAM_STT_MODEL`, `SARVAM_CHAT_MODEL`, `SARVAM_TRANSLATE_MODEL`, `SARVAM_TTS_MODEL`) via `.env.local` with zero code changes.
- **Per-Capability Telemetry:** Tracks `request_id`, `http_status`, `latency_ms` (`avg / p50 / p95`), success rate, and fallback counts — **zero audio, transcripts, or PII logged**.
- **Saaras v4 A/B Mode Probe:** Record one shop-floor clip to compare `mode="codemix" + keyterms` side-by-side against plain `mode="transcribe"` (no keyterms), with latency and `request_id` for both.
- **1-Tap Quality Ratings:** Compact 👍 / 👎 bar with diagnostic tags (`Tanglish/Hinglish`, `Keyterm hit`, `Translation tone`, `TTS pronunciation`, `Noise handling`, `Wrong match`) on `/record` and `/ask`.
- **One-Click Report Export:** Download an anonymized **`.md`** or **`.json`** field report from `/beta`.

---

## Safety, Privacy & Isolation

- **Server-only Sarvam API key:** Every model call executes inside Next.js API routes; the browser never sees `SARVAM_API_KEY`.
- **Strict Tenant & Role Isolation:** Sessions use HMAC-SHA256 signed `HttpOnly` cookies (`userId`, `workshopId`, `role`). PINs are stored as salted `scrypt` hashes. Every DB query, audio proxy, and QR lookup filters by `workshop_id`.
- **Supabase RLS & Private Storage:** Row Level Security is enabled on all tables (`anon` locked out by default), and voice recordings + cached TTS MP3s live in the private `aasaan-media` bucket.
- **Anti-Hallucination Guards:** The server strips any `record_id` not present in the queried `approved` candidate set, drops `low` confidence guesses, and never invents repair advice.
- **Failure Resilience:** Handles mic permission denial, silent/noisy audio (Web Audio RMS meter), API timeouts, and spotty shop-floor Wi-Fi (multi-clip IndexedDB offline queue + one-tap retry + typed fallback).

---

## Quick Start

```bash
git clone https://github.com/chellamuthukumar001/Aasaan.git
cd Aasaan
npm install
cp .env.example .env.local   # Add SARVAM_API_KEY, SESSION_SECRET, and Supabase keys
npm run dev                  # Open http://localhost:3000
```

> **Local dev fallback:** If `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are omitted locally, Aasaan runs against a gitignored `./data/` JSON + disk store pre-seeded with the same sample data.

<details>
<summary><b>🔑 Sample Data Credentials (<code>SAMPLE DATA</code> — click to expand)</b></summary>

| Workshop | Code | User | Role | PIN | Default Language |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Shakti Precision Works (SAMPLE) | `SHK01` | Lakshmi | Owner | `1111` | Tamil (`ta-IN`) |
| Shakti Precision Works (SAMPLE) | `SHK01` | Murugan | Technician | `2222` | Tamil (`ta-IN`) |
| Shakti Precision Works (SAMPLE) | `SHK01` | Rajesh | Worker | `3333` | Hindi (`hi-IN`) |
| Vinayaka Auto Parts (SAMPLE) | `VNK02` | Suresh | Owner | `4444` | English (`en-IN`) |
| Vinayaka Auto Parts (SAMPLE) | `VNK02` | Amit | Worker | `5555` | Hindi (`hi-IN`) |

**Verify isolation:** Sign in as `SHK01 / 3333` and visit `/ask?m=VNK-PRS-09`. The foreign workshop's machine and repair `FIX-2001` are blocked and never exposed.

</details>

<details>
<summary><b>🗄️ Supabase Setup (click to expand)</b></summary>

1. Create a Supabase project and open **SQL Editor → New query**.
2. Run [`supabase/schema.sql`](supabase/schema.sql) (creates core tables, RLS policies, and private `aasaan-media` storage bucket).
3. Run [`supabase/migration-v2.sql`](supabase/migration-v2.sql) (adds `workshop_settings`, `spare_parts`, and `training_attempts` with RLS).
4. Run [`supabase/seed.sql`](supabase/seed.sql) for the clearly labelled `SAMPLE DATA` workshops (`SHK01` and `VNK02`).
5. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` (never use the `anon` key on the server).

</details>

<details>
<summary><b>🗺️ Screens & API Routes (click to expand)</b></summary>

**Screens**
- `/login` — Branded hero login with Workshop Code + PIN, quick-fill sample chips, and **Replay Intro**
- `/` — Home with live downtime summary, repeat-fault alert banner, two large buttons (**Record a Fix** / **Ask Aasaan**), feature grid, and floating bottom nav
- `/record` — Consent gate, 30 s recorder, **Save Offline** button, Saaras v4 → Sarvam-105B confirm form
- `/ask` — QR deep-link (`/ask?m=<qr_id>`), voice/typed query, safety banner, translated TTS + original audio, Open Fault escalation
- `/insights` — Repeat fault warnings (≥3× / 30 d), downtime cost estimator (`₹/hr`), and Expert Gap report
- `/parts` — Spare parts used across repairs with stock status toggles, quantity steppers, and filters
- `/training` — Worker practice drills on approved past faults with **Sarvam-105B** grounded feedback
- `/offline` — Multi-clip IndexedDB offline recording queue with one-tap **Process All**
- `/machines` — Branded machine list + print-ready QR stickers (+ owner Add Machine form)
- `/approve` — Owner approval queue (Pending / Live / Rejected / Open Faults) + Workshop Impact strip
- `/beta` — Sarvam Beta Lab (telemetry, Saaras v4 A/B probe, ratings, `.md`/`.json` export)

**API Routes**
- `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me`
- `GET/POST /api/machines` · `GET/POST /api/faults` · `GET /api/health`
- `POST /api/repairs/transcribe` · `POST /api/repairs/extract` · `GET/POST /api/repairs`
- `PATCH /api/repairs/[id]/status` · `GET /api/repairs/[id]/audio`
- `POST /api/ask` · `GET /api/tts/[translationId]`
- `GET /api/insights` · `GET/PATCH /api/settings` · `GET/PUT /api/parts` · `GET/POST /api/training`
- `GET /api/beta/metrics` · `POST /api/beta/feedback` · `POST /api/beta/probe` · `GET /api/beta/export`

</details>

---

## Verification

```bash
npx eslint src scripts
npx tsc --noEmit
node --env-file=.env.local --import tsx scripts/smoke-test.ts
npm run build
```

---

## Deploy to Vercel

1. Import this repository into [Vercel](https://vercel.com/new).
2. Add Environment Variables from [`.env.example`](.env.example):
   - `SARVAM_API_KEY`
   - `SESSION_SECRET` (random 32+ char hex string)
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_STORAGE_BUCKET=aasaan-media`
   - `AUTO_APPROVE_NEW_REPAIRS=false`
3. Deploy — HTTPS enables mobile microphone access on Android Chrome and iOS Safari automatically.

---

<div align="center">
<sub>Built with Next.js, Supabase, and Sarvam AI (Saaras v4 · Sarvam-105B · Mayura v1 · Bulbul v4 Flash).</sub>
</div>
