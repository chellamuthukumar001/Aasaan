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
| Tanglish fix with machine name + `6205 bearing` | `ta-IN` | Keyterms captured verbatim in `codemix` | _(paste from `/beta`)_ | | | |
| Noisy shop-floor audio (~80 dB) | `ta-IN` | Clear transcript or clean retry prompt | _(paste from `/beta`)_ | | | |
| Silent / 1 s dead mic clip | any | Flagged silent locally / clean `400`/`422` | _(paste from `/beta`)_ | | | |
| Hindi query matching Tamil repair (`FIX-1001`) | `hi-IN → ta-IN` | Returns `FIX-1001` + Hindi Bulbul audio + Tamil original | _(paste from `/beta`)_ | | | |
| Unknown fault (no matching approved repair) | `hi-IN` | Verbatim: `No past fix found, call a technician.` | _(paste from `/beta`)_ | | | |
| Missing fields in voice note (no downtime said) | `ta-IN` | `downtime_minutes: null` (never guessed) | _(paste from `/beta`)_ | | | |
| Cross-workshop QR probe (`SHK01` opens `VNK-PRS-09`) | — | Blocked / not found in workshop | Verified in smoke test | — | — | ✅ |
| `saaras:v4` A/B Probe (`codemix + keyterms` vs `transcribe`) | `ta-IN` | Better technical terms in `codemix` | _(paste from `/beta`)_ | | | |

---

## 3. Measured Telemetry Summary

_(Click **Export .md Report** in `/beta` and paste the generated table here.)_

---

## 4. Constructive Beta Feedback for Sarvam Team

- **What worked remarkably well:** _(fill after live runs)_
- **Edge cases / bugs encountered (with `request_id`s):** _(fill after live runs)_
- **Feature requests / DX notes:** _(e.g., speaker catalog discovery endpoint for `bulbul:v4-flash`, clearer error payload when `keyterms` rejected, direct `ta-IN → hi-IN` colloquial mode notes)_

---

## 5. Daily Hackathon Progress Log (Leaderboard Updates)

- **Day 1:** Verified current `docs.sarvam.ai` specs (`saaras:v4`, `sarvam-105b`, `mayura:v1`, `bulbul:v4-flash`). Built full mobile-first Aasaan MVP + Supabase RLS schema + Record/Extract/Confirm/Save, Ask/Match/Translate/Speak, Owner Approval, and printable QR codes. Added `/beta` Beta Lab with privacy-safe telemetry, Saaras v4 A/B probe, 1-tap human ratings, and Markdown/JSON report export.
- **Day 2:** _(Add live Sarvam key, run real Tamil→Hindi voice tests, attach first latency numbers)_
- **Day 3:** _(Test noisy workshop clips + Saaras v4 A/B `keyterms` probe, collect technician ratings)_
- **Day 4:** _(Deploy to Vercel + Supabase, test on Android & iOS phones, file any Sarvam bugs with `request_id`s)_
- **Day 5:** _(Finalize `BETA_REPORT.md` from `/beta` export, record demo video, submit)_
