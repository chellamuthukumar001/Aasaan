<div align="center">

<img src="public/logo.png" alt="Aasaan Logo" width="170" />

# Aasaan — Voice Repair Memory for 23 Indian Languages

### ஆசான் · आसान · ఆసాన్ · ಆಸಾನ್ · ആശാൻ · আসান · આસાન · ਆਸਾਨ · ଆସାନ · آسان

**Preserve every workshop's repair knowledge by voice — across all 22 scheduled Indian languages + Indian English, with zero hallucinated steps.**

*STT & Translate for all 23 · Bulbul TTS for 11 core · Content Studio Dubbing for 12*

தமிழ் · हिन्दी · English · తెలుగు · ಕನ್ನಡ · മലയാളം · मराठी · বাংলা · ગુજરાતી · ਪੰਜਾਬੀ · ଓଡ଼ିଆ · অসমীয়া · اردو · नेपाली · कोंकणी · कॉशुर / کٲشُر · سنڌي · संस्कृतम् · ᱥᱟᱱᱛᱟᱲᱤ · মৈতৈলোন্ · बड़ो · मैथिली · डोगरी

A technician records a fix in **any of the 23 Indian languages**. Another worker later describes the same fault in **their own language** and gets the **owner-approved** fix translated back — with spoken Bulbul audio on 11 core languages, the original voice clip, and the safety warning attached.

![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_+_Storage-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![23 Indian Languages](https://img.shields.io/badge/Languages-23_Indian_Languages-15803D?style=flat-square)
![Sarvam AI](https://img.shields.io/badge/Sarvam_AI-10_Products_Integrated-141845?style=flat-square)
![Beta Lab](https://img.shields.io/badge/Sarvam_Beta_Lab-Live_Telemetry-F5820D?style=flat-square)

[Quick Start](#quick-start) · [Sarvam Products](#sarvam-products) · [Features](#features) · [How It Works](#how-it-works) · [Live Benchmarks](#live-sarvam-benchmarks) · [Beta Lab](#sarvam-beta-lab-beta) · [Security](#safety-privacy--isolation) · [Deploy](#deploy-to-vercel)

</div>

---

> **⚠️ Safety First:** Every repair answer visually displays **"Isolate power before any repair"** and speaks the localized safety warning *before* reading any repair step. When no approved match is confident, Aasaan strictly replies: **`No past fix found, call a technician.`**

---

## Sarvam Products

Every Sarvam AI product has one clear job inside Aasaan, kept strictly on the server inside dedicated modules under [`src/lib/sarvam/`](src/lib/sarvam/) (re-exported via [`src/lib/sarvam.ts`](src/lib/sarvam.ts)). API keys are never exposed to the browser.

| # | Sarvam Product | Model / Endpoint | Usage in Aasaan (Screen → API Route) | Module File(s) | Status (current key) |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | **Token Factory** | `https://api.sarvam.ai/v2` (`/chat/completions`, `/models`, `/embeddings` via `embeddinggemma-2`) | Routes all LLM JSON calls through `/v2`, pre-filters large repair histories (`>12`) with `embeddinggemma-2` before Prism on `/ask`, and powers the live model catalog & benchmark hub on **`/beta` →** `GET/POST /api/beta/token-factory` | [`src/lib/sarvam/token-factory.ts`](src/lib/sarvam/token-factory.ts), [`src/app/api/beta/token-factory/route.ts`](src/app/api/beta/token-factory/route.ts), [`src/components/TokenFactoryPanel.tsx`](src/components/TokenFactoryPanel.tsx) | Live-verified (`200` on chat, models & 768-d embeddings) |
| 2 | **Sarvam 105B** | `sarvam-105b` (via Token Factory) | **`/record` →** `POST /api/repairs/extract`: extracts `symptom`, `cause`, `fix`, `parts[]`, `downtime_minutes` as validated Zod JSON (1 retry). **`/training` →** `POST /api/training`: grades worker answers. **Webhook →** `POST /api/voice-agent/webhook`: extracts draft repairs from senior tech calls. | [`src/lib/sarvam/extract.ts`](src/lib/sarvam/extract.ts) | Live-verified (`200`, ~262 ms) |
| 3 | **Sarvam Prism** | `sarvam-prism` (`POST /v2/systemone`) | **`/ask` →** `POST /api/ask`: scores each approved past repair (`noul`, threshold `0.60` via `SARVAM_PRISM_MATCH_THRESHOLD`) and rates urgency (`low`–`critical`); below threshold replies `"No past fix found, call a technician."` | [`src/lib/sarvam/prism.ts`](src/lib/sarvam/prism.ts), [`src/app/api/ask/route.ts`](src/app/api/ask/route.ts) | Live-verified (`200`; HIT `0.973–0.976`, MISS `0.021–0.041`) |
| 4 | **Saaras** | `saaras:v4` (`POST /speech-to-text`, `mode="codemix"`) | **`/ask` →** `POST /api/repairs/transcribe` (`purpose="ask"`): transcribes spoken fault descriptions. **`/beta` →** `POST /api/beta/probe`: A/B compares `codemix + keyterms` vs plain `transcribe`. | [`src/lib/sarvam/saaras.ts`](src/lib/sarvam/saaras.ts), [`src/app/api/repairs/transcribe/route.ts`](src/app/api/repairs/transcribe/route.ts), [`src/app/api/beta/probe/route.ts`](src/app/api/beta/probe/route.ts) | Live-verified (`200`, ~880 ms) |
| 5 | **Dictate** | `POST /v2/dictate` (no trailing slash; snapshot `dictate-v1-2026-11-11`) | **`/record` →** `POST /api/repairs/transcribe` (`purpose="record"`): turns a technician's spoken repair note into clean, punctuated text before extraction while keeping raw `transcript` and original audio. | [`src/lib/sarvam/dictate.ts`](src/lib/sarvam/dictate.ts), [`src/app/api/repairs/transcribe/route.ts`](src/app/api/repairs/transcribe/route.ts) | Live-verified (`200`, `mode="codemix"`) |
| 6 | **Mayura / Sarvam Translate** | `POST /translate` (`mayura:v1`, fallback `sarvam-translate:v1` + EN pivot) | **`/ask` →** `POST /api/ask`: translates approved records between Tamil and Hindi while masking/restoring machine names, part numbers, and measurements (cached per record & language). | [`src/lib/sarvam/translate.ts`](src/lib/sarvam/translate.ts), [`src/app/api/ask/route.ts`](src/app/api/ask/route.ts) | Live-verified (`200`, token preservation & spacing verified) |
| 7 | **Bulbul** | `bulbul:v4-flash` (`POST /text-to-speech`, fallback `bulbul:v3/shubh`) | **`/ask` →** `POST /api/ask` (served via `GET /api/tts/[translationId]`): speaks the localized safety warning first, then the approved fix. **`/training` →** `POST /api/studio/dub`: synthesizes fallback source audio if a repair has no recorded clip. | [`src/lib/sarvam/bulbul.ts`](src/lib/sarvam/bulbul.ts), [`src/app/api/ask/route.ts`](src/app/api/ask/route.ts), [`src/app/api/studio/dub/route.ts`](src/app/api/studio/dub/route.ts) | Live-verified (`200`, TA & HI MP3s) |
| 8 | **Document AI** | `sarvam-vision-v1` (`/doc-ai/v1/job/extract`, `/status`, `/results`) | **`/logbook` →** `POST /api/logbook/scan`, `GET /api/logbook/[jobId]`, `POST /api/logbook/save`: scans old paper logbook photos/PDFs into editable draft records saved strictly as `status: "pending"` for owner approval. | [`src/lib/sarvam/doc-ai.ts`](src/lib/sarvam/doc-ai.ts), [`src/app/api/logbook/scan/route.ts`](src/app/api/logbook/scan/route.ts), [`src/app/api/logbook/[jobId]/route.ts`](src/app/api/logbook/[jobId]/route.ts), [`src/app/api/logbook/save/route.ts`](src/app/api/logbook/save/route.ts) | Live-verified (`202` → `200 completed`, extracted structured entry from logbook PNG) |
| 9 | **Voice Agents** | `POST https://apps.sarvam.ai/api/outbounds/v1/orgs/{org_id}/workspaces/{workspace_id}/outbounds` (`X-API-Key`) | **`/ask` →** `POST /api/voice-agent/call`: when no fix is found, calls *only* a consented senior technician. **Webhook →** `POST /api/voice-agent/webhook`: verifies secret token, extracts `role: "user"` turns with `sarvam-105b`, saves as `status: "pending"`. | [`src/lib/sarvam/voice-agents.ts`](src/lib/sarvam/voice-agents.ts), [`src/app/api/voice-agent/call/route.ts`](src/app/api/voice-agent/call/route.ts), [`src/app/api/voice-agent/webhook/route.ts`](src/app/api/voice-agent/webhook/route.ts) | Code + consent gate + webhook complete; returns `503` until separate `SARVAM_VA_*` workspace creds are set |
| 10 | **Content Studio** | `POST https://api.sarvam.ai/dubbing/jobs` (`PUT` upload, `/start`, `/live-status`, `/export-status`) | **`/training` →** `POST /api/studio/dub`, `GET /api/studio/dub/[jobId]`: turns an approved repair's original audio (or Bulbul-synthesized source clip) into a dubbed training clip in another Indian language. | [`src/lib/sarvam/content-studio.ts`](src/lib/sarvam/content-studio.ts), [`src/app/api/studio/dub/route.ts`](src/app/api/studio/dub/route.ts), [`src/app/api/studio/dub/[jobId]/route.ts`](src/app/api/studio/dub/[jobId]/route.ts) | Live-verified (`202` → `100% completed`, exported `Hindi_mastered.wav` + `Hindi.srt`) |

### Model Usage by Screen

- **`/record` (Technician)** → **Dictate** (`mode="codemix"`) → **Sarvam 105B** (via **Token Factory**) → Confirm & save (original audio preserved)
- **`/ask` (Worker)** → **Saaras v4** (voice fault input) → **Sarvam Prism** (match scoring + urgency) → **Mayura / Sarvam Translate** (protected tokens) → **Bulbul v4 Flash** (safety warning first); on no match → **Voice Agents** (consented senior tech call → webhook → **Sarvam 105B** → `pending` draft)
- **`/logbook` (Technician / Owner)** → **Document AI** (`sarvam-vision-v1`) → Editable draft → Saved strictly as `pending`
- **`/training` (Worker / Owner)** → **Sarvam 105B** (via **Token Factory**) grades practice answers + **Content Studio** (with **Bulbul** source fallback) creates dubbed training clips
- **`/beta` (Technician / Owner)** → **Saaras v4** A/B mode probe + live telemetry for every call

> **Notes on setup & manual fallback:**
> - **Voice Agents (#9):** Requires a separate Sarvam Voice Agents workspace (`SARVAM_VA_API_KEY`, `SARVAM_VA_ORG_ID`, `SARVAM_VA_WORKSPACE_ID`, `SARVAM_VA_APP_ID`, `SARVAM_VA_APP_VERSION`, `SARVAM_VA_CONNECTION_ID`, `SARVAM_VA_AGENT_PHONE`, `SARVAM_VA_WEBHOOK_SECRET`). Point the workspace webhook to `https://<your-domain>/api/voice-agent/webhook?token=<SARVAM_VA_WEBHOOK_SECRET>`.
> - **Content Studio (#10) manual option:** If you want visual video captions/avatars instead of audio dubbing, export the approved repair transcript & audio from Aasaan, upload it inside the Sarvam Content Studio web UI, choose the target Indian language (`hi-IN` / `ta-IN`), and share the exported clip with trainees.
> - **All 23 Indian languages (22 scheduled + Indian English):** Aasaan supports `ta-IN`, `hi-IN`, `en-IN`, `te-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `bn-IN`, `gu-IN`, `pa-IN`, `od-IN`, `as-IN`, `ur-IN`, `ne-IN`, `kok-IN`, `ks-IN`, `sd-IN`, `sa-IN`, `sat-IN`, `mni-IN`, `brx-IN`, `mai-IN`, and `doi-IN` in [`src/lib/languages.ts`](src/lib/languages.ts).
>   - **Saaras v4 & Dictate (STT):** all **23** languages (`od-IN` auto-mapped to `or-IN` for Dictate).
>   - **Translate:** all **23** languages (`mayura:v1` for the 11 core languages; auto-routed directly to `sarvam-translate:v1` for the other 12).
>   - **Bulbul TTS:** **11** core languages (`ta`, `hi`, `en`, `te`, `kn`, `ml`, `mr`, `bn`, `gu`, `pa`, `od`); the other 12 show translated text cleanly with a note.
>   - **Content Studio Dubbing:** **12** Indian languages (11 core + `as-IN`; `od-IN` auto-mapped to `or-IN`).
>   - **UI chrome:** full native UI strings for `TA`, `HI`, `EN`; regional safety warnings and English chrome for the remaining 20 languages via the header dropdown.
> - **Dictate gotcha:** Do not add a trailing slash to `/v2/dictate` (returns `307` to `http://`), and omit `language_code` rather than passing `""`. Overlapping multi-word `vocabulary` terms can swallow adjacent Tamil words, so Aasaan calls Dictate cleanly with `mode="codemix"`.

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
| **Closed-Loop Escalation** | Unknown faults can be flagged as **Open Faults** with SLA hours/severity/assignee tracking; when a technician records the fix later, the fault resolves automatically |
| **Printable QR Stickers & Scanner** | `/machines` generates branded `@media print` QR stickers; `/ask` includes an in-app camera **Scan** modal (`BarcodeDetector` + manual fallback) |
| **Expert's Three Questions** | After extraction, technicians can answer *"What did you notice first?"*, *"What did you rule out?"*, and *"What might a beginner get wrong?"* by voice or text (all skippable, approved, translated & spoken) |
| **Not This One Feedback** | Workers can reject a matched fix with a reason; notes stay `pending` until the owner approves them before influencing future Sarvam Prism matching |
| **Sound Fingerprint (Playback Only)** | Attach an optional short machine recording to a repair for human comparison only — zero AI diagnosis from sound |
| **Retirement Mode (`/retire`)** | Guided machine-by-machine voice interview with senior technicians saving every entry as a `pending` draft for owner review |
| **Fading Knowledge Alert (`/changes`)** | When the owner logs a part or machine change, older approved repairs on that machine are flagged (`Needs review`) until a technician confirms they still apply |
| **Danger Stop (Server-Enforced)** | Owners mark high-risk repairs and choose trained workers; untrained workers receive *only* the warning and who to call — steps, media, audio, and translations are blocked server-side (fails closed) |

### Production SaaS Features (P0 · P1 · P2)

| Tier | Feature | Screen / Route | Notes |
| :---: | :--- | :--- | :--- |
| **P0** | **Repair Photos & Short Videos** | `/record`, `POST /api/repairs/media`, `GET /api/repairs/[id]/media/[idx]` | Up to 5 JPG/PNG/WebP/MP4/WebM attachments (≤10 MB), tenant-scoped & Danger Stop locked |
| **P0** | **WhatsApp Business Webhook** | `GET/POST /api/whatsapp/webhook` | Meta verify challenge + `X-Hub-Signature-256` HMAC; returns `503` until `WHATSAPP_*` vars are set |
| **P0** | **Monday Owner Digest + Cron** | `/settings`, `GET/POST /api/digest`, `vercel.json` | Weekly summary (fixes, ₹ downtime, repeat faults, low stock, expert gaps); WhatsApp/Resend or `wa.me` share |
| **P0** | **Rate-Limited Auth & Audit Log** | `/audit`, `POST /api/auth/login`, `GET /api/audit` | Login throttling, deactivated-staff block, and immutable workshop audit trail |
| **P0** | **ISO / Shift-Handover PDF & CSV** | `/report`, `GET /api/report` | Printable A4 maintenance logbook with sign-off lines + CSV/JSON download |
| **P0** | **Preventive Maintenance (PM)** | `/pm`, `GET/POST /api/pm`, `PATCH /api/pm/[id]` | Recurring checkup reminders, overdue flags, pause/resume & roll-forward completion |
| **P1** | **ROI & MTTR Calculator** | `computeRoiMetrics()`, `/settings` | Compares current MTTR against configurable `baseline_mttr_minutes` & estimates ₹ saved |
| **P1** | **Spare-Part Reorder Alerts** | `GET /api/parts/reorder` | Flags low/out-of-stock parts and builds a prefilled `wa.me` supplier order message |
| **P1** | **Safety Certificates & Expiry** | `/certs`, `GET/POST /api/certs`, `PATCH /api/certs/[id]` | Issue time-limited machine certs (≥70% pass), revoke/restore, enforce expiry against Danger Stop |
| **P1** | **In-App QR Camera Scanner** | `QrScannerModal.tsx` (`/ask`) | Live camera scan (`BarcodeDetector`) with manual/paste QR fallback |
| **P1** | **Hands-Free Glove & Voice Cmd** | `HandsFreeControls.tsx` (`RepairAnswerCard`) | 48px `Play`, `Slow 0.75×`, `Stop`, and Web Speech API voice commands |
| **P1** | **Repair Edit & Version History** | `PATCH /api/repairs/[id]`, `GET /api/repairs/[id]/versions` | Snapshots prior version before edits; non-owner edits to approved fixes return to `pending` |
| **P1** | **Low-Bitrate Audio Helper** | `src/lib/audio-compress.ts` | 16–32 kbps Opus bitrate guidance & file-size estimation for weak 2G/3G networks |
| **P1** | **23-Language UI Dictionary** | `src/lib/i18n-ui.ts` | Native core labels, safety warnings, and no-fix messages for all 23 Indian languages |
| **P2** | **Multi-Plant Fleet Rollup** | `/fleet`, `GET/POST /api/fleet` | Owner-linked plant groups comparing approved fixes and downtime across workshops |
| **P2** | **White-Label OEM Branding** | `/settings`, `PATCH /api/settings` | Custom brand name, hex primary/accent colors, and logo URL |
| **P2** | **Machine Starter Knowledge Packs** | `/packs`, `GET/POST /api/packs` | Curated ELGi, Jyoti, and Kirloskar checklists imported strictly as `pending` drafts |
| **P2** | **ERP / Tally / Zoho Webhooks** | `/settings`, `GET/POST /api/integrations` | HMAC-SHA256 signed outbound webhooks with test ping & delivery logs |
| **P2** | **Razorpay Billing & API Quota** | `/settings`, `GET /api/billing`, `POST /api/billing/checkout` | Starter/Growth/OEM plans + monthly usage metering (`503` until `RAZORPAY_*` set) |
| **P2** | **Ticket SLA Tracking** | `PATCH /api/faults/[id]` | Assign technician, severity (`low`–`critical`), SLA hours, and resolution notes |
| **P2** | **Role-Based Staff Admin Panel** | `/admin`, `POST /api/users`, `PATCH /api/users/[id]` | Add staff, assign shifts/languages, reset PINs, deactivate/reactivate (no `pin_hash` leaked) |
| **P2** | **Monitoring, Backups & CI** | `monitoring.ts`, `GET /api/backup`, `.github/workflows/ci.yml` | Optional Sentry error reporting, full JSON workshop backup, and GitHub Actions CI |

---

## How It Works

```mermaid
flowchart LR
    subgraph Record["1 · Capture (/record · /logbook)"]
        A["Consent + 30s Mic<br/>(or Save Offline)"] --> B["Dictate (/v2/dictate)<br/>mode=codemix"]
        B --> C["Sarvam-105B (Token Factory)<br/>Strict JSON + Zod"]
        L1["Paper Logbook Photo/PDF"] --> L2["Document AI<br/>sarvam-vision-v1"]
        L2 --> D["Confirm Drafts (pending)"]
        C --> D
        D --> E[("Supabase Postgres<br/>+ Private Audio")]
    end

    subgraph Ops["2 · Verify & Train (Owner & Worker)"]
        E --> F["Owner Approval Queue<br/>Play Original Audio"]
        F -->|Approved| G["Live Knowledge Base"]
        G --> O["Insights · Spare Parts<br/>Training (105B + Content Studio)"]
    end

    subgraph Ask["3 · Resolve (/ask · Hindi)"]
        H["Scan QR / Voice Query<br/>Saaras v4 (codemix)"] --> I["Sarvam Prism (/v2/systemone)<br/>Match Score + Urgency"]
        G --> I
        I -->|">= 0.60 Match"| J["Mayura / Sarvam Translate<br/>Protected Tokens (cached)"]
        J --> K["Bulbul v4 Flash TTS<br/>Safety Warning First"]
        K --> L["Hindi Audio + Original Tamil"]
        I -->|"< 0.60 / Empty"| M["No past fix found,<br/>call a technician.<br/>+ Consented Voice Agent Call"]
    end
```

---

## Live Sarvam Benchmarks

Verified end-to-end across the core live Sarvam AI endpoints (initial benchmark pass below + live `sarvam-prism` and `dictate` checks recorded above):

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

- **Active Model Strip:** Swap any early-access checkpoint (`SARVAM_STT_MODEL`, `SARVAM_CHAT_MODEL`, `SARVAM_TRANSLATE_MODEL`, `SARVAM_TTS_MODEL`) via `.env.local` with zero code changes — highlights `Token Factory (/v2)`, `sarvam-prism`, and `embeddinggemma-2`.
- **Token Factory Hub (`/v2`):** Fetches the live catalog from `GET /v2/models` (14 models with INR pricing & context windows) and includes an interactive model bench (`POST /api/beta/token-factory`) to test structured repair extraction across serverless chat models (`sarvam-105b`, `sarvam-105b-conversations`, `gemma4`, `qwen38-27b`, `glm5.3-flash`, `deepseekv4.1-flash-1214`, etc.).
- **Per-Capability Telemetry:** Tracks `request_id`, `http_status`, `latency_ms` (`avg / p50 / p95`), success rate, and fallback counts — **zero audio, transcripts, or PII logged**.
- **Saaras v4 A/B Mode Probe:** Record one shop-floor clip to compare `mode="codemix" + keyterms` side-by-side against plain `mode="transcribe"` (no keyterms), with latency and `request_id` for both.
- **1-Tap Quality Ratings:** Compact 👍 / 👎 bar with diagnostic tags (`Tanglish/Hinglish`, `Keyterm hit`, `Translation tone`, `TTS pronunciation`, `Noise handling`, `Wrong match`) on `/record` and `/ask`.
- **One-Click Report Export:** Download an anonymized **`.md`** or **`.json`** field report from `/beta`.

---

## Token Factory (`/v2`) Integration

All LLM, decision, and embedding traffic flows through **`https://api.sarvam.ai/v2`** via [`src/lib/sarvam/token-factory.ts`](src/lib/sarvam/token-factory.ts) and [`src/lib/sarvam/prism.ts`](src/lib/sarvam/prism.ts):

| Token Factory Endpoint | Model | Role in Aasaan |
| :--- | :--- | :--- |
| `POST /v2/chat/completions` | `sarvam-105b` (env-swappable via `SARVAM_CHAT_MODEL`) | Strict JSON repair extraction on `/record`, `/training` grading, and Voice Agent webhook parsing |
| `POST /v2/systemone` | `sarvam-prism` | Calibrated match scoring (threshold `0.60`) and fault urgency rating on `/ask` |
| `POST /v2/embeddings` | `embeddinggemma-2` (768-dim) | Semantic candidate pre-filter on `/ask` when a machine has `>12` approved repairs (shortlists top 12 before Prism; live score `0.84` on spindle bearing match) |
| `GET /v2/models` | Live catalog (14 models) | Powers the Token Factory Hub & serverless model comparison bench on `/beta` (`GET/POST /api/beta/token-factory`) |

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
4. Run [`supabase/migration-v3.sql`](supabase/migration-v3.sql) (adds Expert's 3 questions, `match_rejections`, `sound_audio_path`, `machine_changes`, and Danger Stop columns).
5. Run [`supabase/migration-v4.sql`](supabase/migration-v4.sql) (adds repair media, version history, `audit_logs`, `pm_schedules`, `training_certs`, `webhook_deliveries`, `billing_records`, `api_usage_monthly`, and multi-plant fleet tables with RLS).
6. Run [`supabase/seed.sql`](supabase/seed.sql) for the clearly labelled `SAMPLE DATA` workshops (`SHK01` and `VNK02`).
7. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local` (never use the `anon` key on the server).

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
- `/training` — Worker practice drills on approved past faults with **Sarvam-105B** grounded feedback + **Content Studio** dubbed training clip generator
- `/logbook` — **Document AI** paper logbook photo/PDF scanner saving editable drafts strictly as `pending`
- `/offline` — Multi-clip IndexedDB offline recording queue with one-tap **Process All**
- `/machines` — Branded machine list + print-ready QR stickers (+ owner Add Machine form)
- `/approve` — Owner approval queue (Pending / Live / Rejected / Open Faults / Not this), Fading Knowledge `Mark Still Valid`, and **Danger Stop** controls
- `/retire` — Guided machine-by-machine voice interview saving `pending` drafts
- `/changes` — Log part/machine changes to flag older repairs for technician review
- `/pm` — Preventive maintenance schedules, overdue alerts, pause/resume & completion
- `/report` — Printable ISO / shift-handover PDF maintenance report + CSV export
- `/certs` — Machine safety certificates & Danger Stop expiry management
- `/packs` — Opt-in machine-model starter knowledge packs (imported as `pending`)
- `/admin` — Role-based staff management (add staff, shifts, languages, deactivate/reactivate)
- `/audit` — Immutable searchable workshop audit log (owner only)
- `/fleet` — Multi-plant owner rollup across linked workshops
- `/settings` — White-label branding, Monday Digest & WhatsApp share, ERP/Tally webhooks, Razorpay billing/quota, and JSON backup download
- `/beta` — Server-authorised Sarvam Beta Lab (telemetry, Saaras v4 A/B probe, ratings, `.md`/`.json` export)

**API Routes**
- `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me`
- `GET/POST /api/users` · `PATCH /api/users/[id]` · `GET /api/audit` · `GET /api/backup`
- `GET/POST /api/machines` · `GET/POST /api/faults` · `PATCH /api/faults/[id]` · `GET /api/health`
- `POST /api/repairs/transcribe` · `POST /api/repairs/extract` · `GET/POST /api/repairs` · `PATCH /api/repairs/[id]`
- `PATCH /api/repairs/[id]/status` · `PATCH /api/repairs/[id]/review` · `PATCH /api/repairs/[id]/danger` · `GET /api/repairs/[id]/versions`
- `GET /api/repairs/[id]/audio` · `POST /api/repairs/sound` · `GET /api/repairs/[id]/sound`
- `POST /api/repairs/media` · `GET /api/repairs/[id]/media/[idx]`
- `POST /api/ask` · `GET/POST /api/ask/feedback` · `PATCH /api/ask/feedback/[id]` · `GET /api/tts/[translationId]`
- `GET /api/insights` · `GET/PATCH /api/settings` · `GET/PUT /api/parts` · `GET /api/parts/reorder`
- `GET/POST /api/training` · `GET/POST /api/certs` · `PATCH /api/certs/[id]`
- `GET/POST /api/changes` · `GET/POST /api/pm` · `PATCH /api/pm/[id]` · `GET /api/report`
- `GET/POST /api/digest` · `GET/POST /api/whatsapp/webhook` · `GET/POST /api/integrations`
- `GET /api/billing` · `POST /api/billing/checkout` · `GET/POST /api/fleet` · `GET/POST /api/packs`
- `POST /api/logbook/scan` · `GET /api/logbook/[jobId]` · `POST /api/logbook/save`
- `GET/POST /api/voice-agent/call` · `POST /api/voice-agent/webhook`
- `POST /api/studio/dub` · `GET /api/studio/dub/[jobId]`
- `GET /api/beta/metrics` · `POST /api/beta/feedback` · `POST /api/beta/probe` · `GET/POST /api/beta/token-factory` · `GET /api/beta/export`

</details>

---

## Verification

```bash
npx eslint src scripts
npx tsc --noEmit
node --env-file=.env.local --import tsx scripts/smoke-test.ts
node --import tsx scripts/safety-permissions.test.ts
node --import tsx scripts/v4-features.test.ts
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
   - `SARVAM_PRISM_MATCH_THRESHOLD=0.60`
   - `SARVAM_VA_*` *(optional — required only for live Voice Agents outbound calls)*
3. Deploy — HTTPS enables mobile microphone access on Android Chrome and iOS Safari automatically.

---

<div align="center">
<sub>Built with Next.js, Supabase, and Sarvam AI (Token Factory · Sarvam-105B · Prism · Saaras v4 · Dictate · Mayura v1 · Bulbul v4 Flash · Document AI · Voice Agents · Content Studio).</sub>
</div>
