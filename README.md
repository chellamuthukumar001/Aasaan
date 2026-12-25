# Aasaan (ஆசான் · आसान)

**Save a workshop's repair knowledge by voice.**  
A technician records a fix in Tamil. A worker later describes the same fault in Hindi and hears the owner-approved fix spoken back in Hindi—with the original Tamil transcript and audio attached, and zero AI-invented repair steps.

---

## Core Safety & Trust Principles

- **Strict grounding (zero hallucinations):** Matching queries **only** `approved` repairs from the **same workshop** and **same machine**. Returns at most 3 matches with their `record_code` (e.g. `FIX-1001`). When uncertain, it replies verbatim: **`No past fix found, call a technician.`**
- **Lockout/Tagout safety:** `"Isolate power before any repair"` is shown on **every** answer and spoken **first** before the translated fix audio.
- **Voice consent:** Explicit consent is required before recording.
- **Server-side tenant & role isolation:** Every API route verifies an HMAC-signed `HttpOnly` session cookie (`userId`, `workshopId`, `role`) and filters strictly by `workshop_id`. Row Level Security (RLS) is enabled on all Supabase tables.
- **Resilient on noisy factory floors:**
  - Live Web Audio mic level meter flags silent/noisy clips.
  - 30-second countdown matches Saaras v4's REST limit.
  - Recorded clips persist in **IndexedDB** on network failure so users can tap **Retry** (or switch to typed input).
  - Extraction validates strict JSON via **Zod**, retries once automatically, and falls back to pre-filled manual entry.

---

## Verified Sarvam AI Stack (`docs.sarvam.ai`)

All Sarvam calls run **server-side only** using `SARVAM_API_KEY`:

| Purpose | Endpoint | Model | Notes |
| :--- | :--- | :--- | :--- |
| Speech to Text | `POST /speech-to-text` | **`saaras:v4`** | `mode: "codemix"`, dynamic workshop `keyterms` (machine names + shop-floor jargon), 30 s REST limit |
| Extraction & Matching | `POST /v2/chat/completions` | **`sarvam-105b`** | OpenAI-compatible JSON mode (`response_format: { type: "json_object" }`), validated with Zod |
| Translation | `POST /translate` | **`mayura:v1`** (fallback `sarvam-translate:v1`) | `modern-colloquial` mode for shop-floor speech, chunked ≤950 chars, cached in DB |
| Text to Speech | `POST /text-to-speech` | **`bulbul:v4-flash`** (fallback `bulbul:v3` / `shubh`) | MP3 output cached per `(repair_id, target_lang)` in Storage |

---

## Beta Testers Track Tooling (`/beta`)

Built specifically for the **Sarvam End-Year Hackathon — Beta Testers Track**:

- **Live Telemetry & Reliability Console (`/beta`):** Logs privacy-safe metrics (`request_id`, `model`, `endpoint`, `http_status`, `latency_ms`, `fallback_used`, `error_code` — **never** audio or transcripts) with per-capability **p50 / p95 latency** and success rates.
- **Saaras v4 A/B Mode Probe:** Record one shop-floor clip inside `/beta` and compare `mode="codemix" + keyterms` side-by-side against plain `mode="transcribe"` (without keyterms), with latency and `request_id` for both calls.
- **1-Tap Human Quality Ratings:** Compact 👍 / 👎 + diagnostic tags (`Tanglish/Hinglish`, `Keyterm hit`, `Translation tone`, `TTS pronunciation`, `Noise handling`, `Wrong match`) embedded on `/record` extraction and `/ask` answer cards.
- **Env-Swappable Beta Models:** Swap any early-access model ID (e.g. `SARVAM_CHAT_MODEL=sarvam-105b-conversations`) in `.env.local` with zero code changes.
- **One-Click Field Report Export:** Download an anonymized Markdown (`.md`) or JSON report directly from `/beta` to attach to [BETA_REPORT.md](BETA_REPORT.md) and share with the Sarvam team.

---

## Hackathon-Winning Enhancements Included

- **Dynamic `keyterms` + `codemix` STT** for Tanglish/Hinglish repair vocabulary.
- **Cached translations & TTS audio** for instant, quota-saving demo playback.
- **Closed-loop "Open Fault" escalation:** When no past fix matches, workers tap once to flag the fault for technicians; recording the fix auto-resolves it.
- **Printable Shop-Floor QR Stickers:** `/machines` includes `@media print` QR cards deep-linking straight to `/ask?m=<qr_id>`.
- **Workshop Impact micro-dashboard** on `/approve` (approved fixes, downtime logged, languages saved).
- **IndexedDB offline clip recovery** so flaky workshop Wi-Fi never drops a recording.

---

## Sample Data Credentials (CLEARLY LABELLED SAMPLE DATA)

| Workshop | Code | User | Role | PIN | Default Language |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Shakti Precision Works (SAMPLE) | `SHK01` | Lakshmi | Owner | `1111` | Tamil (`ta-IN`) |
| Shakti Precision Works (SAMPLE) | `SHK01` | Murugan | Technician | `2222` | Tamil (`ta-IN`) |
| Shakti Precision Works (SAMPLE) | `SHK01` | Rajesh | Worker | `3333` | Hindi (`hi-IN`) |
| Vinayaka Auto Parts (SAMPLE) | `VNK02` | Suresh | Owner | `4444` | English (`en-IN`) |
| Vinayaka Auto Parts (SAMPLE) | `VNK02` | Amit | Worker | `5555` | Hindi (`hi-IN`) |

> **Tenant isolation test:** Log in as `SHK01 / 3333` and open `/ask?m=VNK-PRS-09`. Aasaan rejects the foreign machine QR code and never exposes `VNK02` records or `FIX-2001`.

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment:**
   ```bash
   cp .env.example .env.local
   ```
   Set at minimum:
   - `SARVAM_API_KEY` — from your Sarvam AI dashboard
   - `SESSION_SECRET` — any 32+ char random hex string (`openssl rand -hex 32`)
   - *(Recommended for production)* `SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY`

   > If Supabase env vars are omitted in local dev, Aasaan automatically runs against a persistent local JSON + disk store in `./data/` (gitignored) pre-seeded with the same sample data.

3. **Run dev server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

---

## Supabase + Vercel Production Deployment

1. Create a **Supabase** project.
2. Open **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql) (creates tables, indexes, RLS policies, and private `aasaan-media` storage bucket).
3. Run [`supabase/seed.sql`](supabase/seed.sql) for the clearly labelled sample data (skip or delete before real factory use).
4. Push this repo to GitHub and import it into **Vercel**.
5. Add these Environment Variables in Vercel:
   - `SARVAM_API_KEY`
   - `SESSION_SECRET`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_STORAGE_BUCKET=aasaan-media`
   - `AUTO_APPROVE_NEW_REPAIRS=false`
6. Deploy and open the live HTTPS URL on your phone (HTTPS is required by mobile browsers for microphone access).

---

## Build Verification & Smoke Tests

```bash
npx tsc --noEmit
npx tsx scripts/smoke-test.ts
npm run build
```

---

## Screens

- `/login` — Workshop Code + PIN login (+ clearly labelled sample quick-fill chips)
- `/` — Home with two large buttons (**Record a Fix** / **Ask Aasaan**) + navigation
- `/record` — Consent gate, 30 s recorder with live energy meter, retry queue, Saaras v4 transcribe, Sarvam-105b strict JSON extraction, manual fallback, confirm & save
- `/ask` — Machine picker / QR deep-link, voice or typed query, approved-only matching, safety banner, Hindi/Tamil/English TTS audio + original source audio & transcript, Open Fault escalation
- `/machines` — Machine list + print-ready QR sticker sheet (+ owner Add Machine form)
- `/approve` — Owner approval queue (pending/live/rejected), original audio review, Open Faults queue, workshop impact metrics
