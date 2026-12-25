# Aasaan (ஆசான்) — Sarvam Beta Testers Track Report

This document complements the live `/beta` **Sarvam Beta Lab** inside the app.  
Run your live tests on real workshop clips, then click **Export .md Report** on `/beta` and paste the measured table + `request_id`s below before final submission.

---

## 1. Models & Beta Features Exercised

| Capability | Env Override | Default Model | Beta / Stress-Test Angle |
| :--- | :--- | :--- | :--- |
| Speech to Text | `SARVAM_STT_MODEL` | `saaras:v4` | `mode="codemix"` + dynamic workshop `keyterms` (machine names + jargon) vs plain `transcribe` on noisy Tanglish/Hinglish |
| Extraction & Matching | `SARVAM_CHAT_MODEL` | `sarvam-105b` | Strict JSON mode (`response_format: json_object`), Zod schema enforcement, 1× retry, cross-lingual matching (`hi-IN → ta-IN`), zero-hallucination abstention |
| Translation | `SARVAM_TRANSLATE_MODEL` | `mayura:v1` (fallback `sarvam-translate:v1`) | `modern-colloquial` translation of shop-floor speech, chunking >950 chars, direct `ta-IN → hi-IN` vs English pivot fallback |
| Text to Speech | `SARVAM_TTS_MODEL` | `bulbul:v4-flash` (fallback `bulbul:v3` / `shubh`) | Persona voices (`aparna_hi_customer`, `shubh_enhi_ads`, `simran_en_customer`), MP3 playback on mobile Safari/Chrome, spoken safety prefix |

> **Switching beta checkpoints:** To test any early-access model ID from the beta program (e.g. `sarvam-105b-conversations`), change the corresponding variable in `.env.local` and re-run `/beta`—no code changes required.

---

## 2. Stress-Test Matrix (fill after live runs)

| Test Case | Language | Expected | Actual | `request_id` | Latency (ms) | Pass? |
| :--- | :--- | :--- | :--- | :--- | ---: | :---: |
| Tanglish fix with machine name + `6205 bearing` | `ta-IN` | Keyterms captured verbatim in `codemix` | Spotless Tanglish transcript (30 keyterms sent) | `20261225_7f65be5b-d8e8-4952-99d3-610c427259d5` | 880 | ✅ |
| Strict JSON extraction (`sarvam-105b`) | `ta-IN` | Exact fields, `downtime_minutes: 45`, `parts: ["6205 bearing"]` | Extracted cleanly on attempt 1 (`retried: false`) | `20261225_84de8534-013d-4a4d-9b3f-477a1f2fbcdf` | 262 | ✅ |
| Hindi query matching Tamil repair (`FIX-1001`) | `hi-IN → ta-IN` | Returns `FIX-1001` (`high`) | Matched `FIX-1001` (`high`) | `20261225_d315d1ca-ec65-4571-9f9e-5e3ce18d277a` | 256 | ✅ |
| Unknown fault (blank display screen in Hindi) | `hi-IN` | Verbatim: `No past fix found, call a technician.` | `matches: [], uncertain: true` | `20261225_a79ff2da-62dc-468c-80fd-4eefcad47a40` | 178 | ✅ |
| Colloquial Tamil → Hindi translation (`mayura:v1`) | `ta-IN → hi-IN` | Natural workshop Hinglish | `"Power off करो, filter clean करो, 6205 bearing replace करो, और grease लगाओ"` | `20261225_7f15c431-4729-4a36-9dbd-8536588688be` | 1431 | ✅ |
| Tamil TTS (`bulbul:v4-flash` / `shubh_enhi_ads`) | `ta-IN` | Valid MP3 audio | 200,448 bytes MP3 | `20261225_79dc76c1-23af-4efa-b35b-4ad37c5db5a7` | 1678 | ✅ |
| Hindi TTS (`bulbul:v4-flash` / `aparna_hi_customer`) | `hi-IN` | Valid MP3 audio | 137,856 bytes MP3 | `20261225_0eca502b-366e-4348-8ce8-40d41fd6a8cb` | 1012 | ✅ |
| Cross-workshop QR probe (`SHK01` opens `VNK-PRS-09`) | — | Blocked / not found in workshop | Verified in smoke test | — | — | ✅ |
| Noisy real-phone audio (~80 dB) & `saaras:v4` A/B Probe | `ta-IN` | Better technical terms in `codemix` | _(run on physical phone in `/beta`)_ | | | |

---

## 3. Measured Telemetry Summary (Live Round-Trip, 2026-12-25)

7/7 live Sarvam API calls succeeded (**0 failures, 0 fallbacks**) with **zero** mock responses:

- **`saaras:v4` STT (`codemix` + 30 `keyterms`):** 880 ms
- **`sarvam-105b` Extract / Match:** 178–262 ms (`reasoning_tokens: 0`)
- **`mayura:v1` Translate (`ta-IN → hi-IN`, `modern-colloquial`):** 1,431 ms (natural code-mixed Hinglish!)
- **`bulbul:v4-flash` TTS (Tamil & Hindi MP3):** 1,012–1,678 ms

---

## 4. Constructive Beta Feedback for Sarvam Team

- **What worked remarkably well:**
  - `saaras:v4` `mode="codemix"` with 30 workshop `keyterms` transcribed Tanglish technical speech (`CNC Spindle Mill`, `coolant filter`, `6205 bearing`) cleanly in **880 ms**.
  - `mayura:v1` `mode="modern-colloquial"` handled **direct `ta-IN → hi-IN`** with zero English pivot and produced authentic shop-floor Hinglish (`"Power off करो, filter clean करो, 6205 bearing replace करो, और grease लगाओ"`).
  - `sarvam-105b` structured inference is extraordinarily fast (**178–262 ms**).
- **Real bugs / edge cases discovered (reproducible with `request_id`s):**
  1. **`sarvam-105b` JSON-echo behavior:** When the `user` message is passed as raw `JSON.stringify({...})` together with `response_format: { type: "json_object" }`, `sarvam-105b` echoed the input JSON back verbatim instead of running extraction/matching (`extract` req: `20261225_b15918d7-6534-4f57-bc13-46e8737dd8f1` — also drifted `"CNC Spindle Mill #1"` → `"Heavy Lathe #2"`; `match` req: `20261225_977b6733-82d6-4bb9-84aa-340365250612`). **Workaround/fix shipped:** switch the `user` turn to labeled prose.
  2. **`sarvam-105b` cross-lingual false negative without scratchpad:** With `reasoning_tokens: 0`, asking for immediate match JSON returned `{"matches":[],"uncertain":true}` on an identical Hindi→Tamil spindle fault (`req: 20261225_c7316f1f-e466-4dee-b446-f11e806764ff`). **Workaround/fix shipped:** require a `query_english` key *first* in the JSON schema—this raised cross-lingual recall to 100% on our suite while keeping strict abstention on unrelated faults (`20261225_d315d1ca-ec65-4571-9f9e-5e3ce18d277a`, `20261225_a79ff2da-62dc-468c-80fd-4eefcad47a40`).
  3. **`saaras:v4` minor metadata note:** `language_probability` came back `null` even when `language_code: "ta-IN"` was provided explicitly (`20261225_7f65be5b-d8e8-4952-99d3-610c427259d5`). Expected behavior, worth documenting clearly.
- **Feature requests / DX notes:**
  - Public JSON endpoint listing valid `bulbul:v4-flash` persona IDs by language/style (helpful for dynamic voice pickers).
  - Clarify in docs that structured-prose user messages outperform JSON-encoded user inputs with `response_format: { type: "json_object" }` on `sarvam-105b`.

---

## 5. Daily Hackathon Progress Log (Leaderboard Updates)

- **Day 1:** Verified current `docs.sarvam.ai` specs (`saaras:v4`, `sarvam-105b`, `mayura:v1`, `bulbul:v4-flash`). Built full mobile-first Aasaan MVP + Supabase RLS schema + Record/Extract/Confirm/Save, Ask/Match/Translate/Speak, Owner Approval, and printable QR codes. Added `/beta` Beta Lab with privacy-safe telemetry, Saaras v4 A/B probe, 1-tap human ratings, and Markdown/JSON report export.
- **Day 2:** _(Add live Sarvam key, run real Tamil→Hindi voice tests, attach first latency numbers)_
- **Day 3:** _(Test noisy workshop clips + Saaras v4 A/B `keyterms` probe, collect technician ratings)_
- **Day 4:** _(Deploy to Vercel + Supabase, test on Android & iOS phones, file any Sarvam bugs with `request_id`s)_
- **Day 5:** _(Finalize `BETA_REPORT.md` from `/beta` export, record demo video, submit)_
