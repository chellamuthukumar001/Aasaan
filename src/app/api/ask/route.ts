import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { requireSession } from "@/lib/auth";
import {
  getCachedTranslation,
  getMachineById,
  getMachineByQrId,
  listMatchRejections,
  listRepairs,
  upsertCachedTranslation,
} from "@/lib/db";
import {
  getLangConfig,
  isValidLang,
  NO_FIX_FALLBACK_TEXT,
  SAFETY_BANNER_TEXT,
  type LangCode,
} from "@/lib/languages";
import {
  canAccessFullRepair,
  getDangerContactName,
  getDangerWarning,
} from "@/lib/safety";
import { LangCodeSchema } from "@/lib/schemas";
import { synthesizeWithBulbul } from "@/lib/sarvam/bulbul";
import { scoreRepairsWithPrism } from "@/lib/sarvam/prism";
import { rankCandidatesWithEmbeddings } from "@/lib/sarvam/token-factory";
import { translateText } from "@/lib/sarvam/translate";
import { uploadAudioObject } from "@/lib/storage";
import { logSarvamTelemetry } from "@/lib/telemetry";

const AskRequestSchema = z.object({
  machine_id: z.string().optional(),
  qr_id: z.string().optional(),
  query: z.string().trim().min(2).max(1000),
  language: LangCodeSchema.default("hi-IN"),
  reply_language: LangCodeSchema.optional(),
});

export async function POST(req: Request) {
  try {
    const session = await requireSession();
    const body = await req.json().catch(() => null);
    const parsed = AskRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please describe the fault." },
        { status: 400 }
      );
    }

    // Resolve machine strictly within caller's workshop (blocks cross-tenant QR/ID probes!)
    let machine = parsed.data.machine_id
      ? await getMachineById(session.workshopId, parsed.data.machine_id)
      : null;
    if (!machine && parsed.data.qr_id) {
      machine = await getMachineByQrId(session.workshopId, parsed.data.qr_id);
    }
    if (!machine) {
      return NextResponse.json(
        { error: "Machine not found in your workshop." },
        { status: 404 }
      );
    }

    const queryLang: LangCode = parsed.data.language;
    const replyLang: LangCode = parsed.data.reply_language || queryLang;
    const replyCfg = getLangConfig(replyLang);

    // Search ONLY approved repairs for the SAME workshop and SAME machine
    const approved = await listRepairs({
      workshopId: session.workshopId,
      machineId: machine.id,
      status: "approved",
    });

    if (approved.length === 0) {
      return NextResponse.json({
        safety: SAFETY_BANNER_TEXT,
        safety_localized: replyCfg.safetyMessage,
        found: false,
        message: NO_FIX_FALLBACK_TEXT,
        message_localized: replyCfg.noFixMessage,
        machine,
        matches: [],
      });
    }

    const onTelemetry = (ev: Parameters<typeof logSarvamTelemetry>[1]) =>
      logSarvamTelemetry(session.workshopId, ev);

    // For large machine histories (>12 approved repairs), shortlist the top 12
    // semantically with Token Factory `embeddinggemma-2` before scoring with Prism.
    let candidates = approved;
    if (approved.length > 12) {
      try {
        const docs = approved.map((r) =>
          [r.symptom, r.cause, r.fix, r.parts.join(", "), r.transcript]
            .filter(Boolean)
            .join(" | ")
        );
        const ranked = await rankCandidatesWithEmbeddings({
          query: parsed.data.query,
          documents: docs,
          topK: 12,
          onTelemetry,
        });
        candidates = ranked.indices.map((idx) => approved[idx]).filter(Boolean);
      } catch (embedErr) {
        console.warn("[ask.embeddings] fallback to recent 12:", embedErr);
        candidates = approved.slice(0, 12);
      }
    }

    // Load ONLY owner-approved "Not this one" notes for this machine;
    // pending or dismissed notes never influence matching.
    const approvedRejections = await listMatchRejections({
      workshopId: session.workshopId,
      machineId: machine.id,
      status: "approved",
    });
    const rejectionMap = new Map<string, string[]>();
    for (const rej of approvedRejections) {
      const list = rejectionMap.get(rej.repair_id) || [];
      list.push(`Query "${rej.query_text.slice(0, 120)}" did not match: ${rej.reason}`);
      rejectionMap.set(rej.repair_id, list);
    }

    // Sarvam Prism (POST /v2/systemone) scores every approved candidate AND rates urgency
    const prismResult = await scoreRepairsWithPrism({
      query: parsed.data.query,
      queryLanguage: queryLang,
      machineName: machine.name,
      candidates: candidates.map((r) => ({
        record_code: r.record_code,
        symptom: r.symptom,
        cause: r.cause,
        fix: r.fix,
        parts: r.parts,
        language: r.language,
        transcript: r.transcript,
        rejection_notes: rejectionMap.get(r.id),
      })),
      onTelemetry,
    });

    if (prismResult.uncertain || prismResult.matches.length === 0) {
      return NextResponse.json({
        safety: SAFETY_BANNER_TEXT,
        safety_localized: replyCfg.safetyMessage,
        found: false,
        message: NO_FIX_FALLBACK_TEXT,
        message_localized: replyCfg.noFixMessage,
        urgency: prismResult.urgency,
        urgency_score: prismResult.urgencyScore,
        prism_threshold: prismResult.threshold,
        prism_request_id: prismResult.requestId,
        machine,
        matches: [],
      });
    }

    // Build enriched match cards (translate preserving machine/part/measurements + Bulbul TTS cache)
    const repairByCode = new Map(approved.map((r) => [r.record_code, r]));
    const enriched = [];

    for (const m of prismResult.matches.slice(0, 3)) {
      const repair = repairByCode.get(m.record_id);
      if (!repair) continue;

      // SERVER-ENFORCED DANGER STOP:
      // Untrained workers MUST receive only the warning and who to call —
      // NEVER steps, cause, symptom, expert notes, original/sound audio, or translations/TTS.
      if (!canAccessFullRepair(session, repair)) {
        enriched.push({
          repair_id: repair.id,
          record_code: repair.record_code,
          confidence: m.confidence,
          match_probability: m.probability,
          reason: "",
          source_language: repair.language,
          reply_language: replyLang,
          technician_name: getDangerContactName(repair),
          downtime_minutes: null,
          parts: [],
          created_at: repair.created_at,
          is_sample: repair.is_sample,
          needs_review: false,
          review_reason: null,
          is_dangerous: true,
          danger_blocked: true,
          danger_warning: getDangerWarning(repair),
          danger_contact_name: getDangerContactName(repair),
          danger_contact_phone: repair.danger_contact_phone?.trim() || null,
          original: {
            symptom: null,
            cause: null,
            fix: null,
            noticed_first: null,
            ruled_out: null,
            beginner_pitfall: null,
            transcript: "",
            audio_url: null,
            sound_audio_url: null,
            media_urls: [],
          },
          translated: null,
          translation_failed: false,
          tts_failed: false,
          match_request_id: prismResult.requestId,
          match_model: prismResult.model,
        });
        continue;
      }

      const sourceLang = isValidLang(repair.language) ? repair.language : "ta-IN";
      const preserveTerms = [machine.name, machine.qr_id, ...repair.parts];
      let cached = await getCachedTranslation(
        session.workshopId,
        repair.id,
        replyLang
      );

      let translationFailed = false;
      let ttsFailed = false;

      if (!cached) {
        try {
          const [
            symptomTx,
            causeTx,
            fixTx,
            partsTx,
            noticedFirstTx,
            ruledOutTx,
            beginnerPitfallTx,
          ] = await Promise.all([
            repair.symptom
              ? translateText({ text: repair.symptom, sourceLang, targetLang: replyLang, preserveTerms, onTelemetry })
              : Promise.resolve(null),
            repair.cause
              ? translateText({ text: repair.cause, sourceLang, targetLang: replyLang, preserveTerms, onTelemetry })
              : Promise.resolve(null),
            repair.fix
              ? translateText({ text: repair.fix, sourceLang, targetLang: replyLang, preserveTerms, onTelemetry })
              : Promise.resolve(null),
            repair.parts.length > 0
              ? translateText({
                  text: repair.parts.join(", "),
                  sourceLang,
                  targetLang: replyLang,
                  preserveTerms,
                  onTelemetry,
                })
              : Promise.resolve(null),
            repair.noticed_first
              ? translateText({ text: repair.noticed_first, sourceLang, targetLang: replyLang, preserveTerms, onTelemetry })
              : Promise.resolve(null),
            repair.ruled_out
              ? translateText({ text: repair.ruled_out, sourceLang, targetLang: replyLang, preserveTerms, onTelemetry })
              : Promise.resolve(null),
            repair.beginner_pitfall
              ? translateText({ text: repair.beginner_pitfall, sourceLang, targetLang: replyLang, preserveTerms, onTelemetry })
              : Promise.resolve(null),
          ]);

          // Build spoken script: safety warning ALWAYS spoken first!
          const spokenParts = [replyCfg.safetyMessage];
          if (symptomTx) spokenParts.push(symptomTx);
          if (causeTx) spokenParts.push(causeTx);
          if (fixTx) spokenParts.push(fixTx);
          if (partsTx) spokenParts.push(partsTx);
          if (noticedFirstTx) spokenParts.push(noticedFirstTx);
          if (ruledOutTx) spokenParts.push(ruledOutTx);
          if (beginnerPitfallTx) spokenParts.push(beginnerPitfallTx);
          const spokenText = spokenParts.join(". ");

          let ttsAudioPath: string | null = null;
          let ttsAudioMime: string | null = null;

          if (replyCfg.supportsTts) {
            try {
              const tts = await synthesizeWithBulbul({
                text: spokenText,
                targetLang: replyLang,
                onTelemetry,
              });
              const ttsKey = `workshops/${session.workshopId}/tts/${repair.id}-${replyLang}.${tts.extension}`;
              ttsAudioPath = await uploadAudioObject({
                storagePath: ttsKey,
                buffer: tts.audioBuffer,
                contentType: tts.mimeType,
              });
              ttsAudioMime = tts.mimeType;
            } catch (ttsErr) {
              console.warn("[ask.tts] failed:", ttsErr);
              ttsFailed = true;
            }
          }

          cached = await upsertCachedTranslation({
            workshopId: session.workshopId,
            repairId: repair.id,
            targetLang: replyLang,
            symptomTx,
            causeTx,
            fixTx,
            partsTx,
            safetyTx: replyCfg.safetyMessage,
            ttsAudioPath,
            ttsAudioMime,
            noticedFirstTx,
            ruledOutTx,
            beginnerPitfallTx,
          });
        } catch (txErr) {
          console.warn("[ask.translate] failed:", txErr);
          translationFailed = true;
        }
      } else if (!cached.tts_audio_path && replyCfg.supportsTts) {
        // Retry TTS generation if previous attempt had failed
        try {
          const spokenParts = [
            cached.safety_tx || replyCfg.safetyMessage,
            cached.symptom_tx,
            cached.cause_tx,
            cached.fix_tx,
            cached.parts_tx,
          ].filter(Boolean);
          const tts = await synthesizeWithBulbul({
            text: spokenParts.join(". "),
            targetLang: replyLang,
            onTelemetry,
          });
          const ttsKey = `workshops/${session.workshopId}/tts/${repair.id}-${replyLang}.${tts.extension}`;
          const path = await uploadAudioObject({
            storagePath: ttsKey,
            buffer: tts.audioBuffer,
            contentType: tts.mimeType,
          });
          cached = await upsertCachedTranslation({
            workshopId: session.workshopId,
            repairId: repair.id,
            targetLang: replyLang,
            symptomTx: cached.symptom_tx,
            causeTx: cached.cause_tx,
            fixTx: cached.fix_tx,
            partsTx: cached.parts_tx,
            safetyTx: cached.safety_tx,
            ttsAudioPath: path,
            ttsAudioMime: tts.mimeType,
          });
        } catch {
          ttsFailed = true;
        }
      }

      enriched.push({
        repair_id: repair.id,
        record_code: repair.record_code,
        confidence: m.confidence,
        match_probability: m.probability,
        reason: m.reason,
        source_language: repair.language,
        reply_language: replyLang,
        technician_name: repair.technician_name,
        downtime_minutes: repair.downtime_minutes,
        parts: repair.parts,
        created_at: repair.created_at,
        is_sample: repair.is_sample,
        needs_review: Boolean(repair.needs_review),
        review_reason: repair.review_reason || null,
        original: {
          symptom: repair.symptom,
          cause: repair.cause,
          fix: repair.fix,
          noticed_first: repair.noticed_first || null,
          ruled_out: repair.ruled_out || null,
          beginner_pitfall: repair.beginner_pitfall || null,
          transcript: repair.transcript,
          audio_url: repair.audio_path ? `/api/repairs/${repair.id}/audio` : null,
          sound_audio_url: repair.sound_audio_path
            ? `/api/repairs/${repair.id}/sound`
            : null,
          media_urls: (repair.media_items || []).map((it, idx) => ({
            url: `/api/repairs/${repair.id}/media/${idx}`,
            kind: it.kind,
            caption: it.caption || null,
          })),
        },
        translated: cached
          ? {
              symptom: cached.symptom_tx,
              cause: cached.cause_tx,
              fix: cached.fix_tx,
              parts: cached.parts_tx,
              noticed_first: cached.noticed_first_tx || null,
              ruled_out: cached.ruled_out_tx || null,
              beginner_pitfall: cached.beginner_pitfall_tx || null,
              safety: cached.safety_tx,
              tts_audio_url: cached.tts_audio_path
                ? `/api/tts/${cached.id}`
                : null,
            }
          : null,
        translation_failed: translationFailed,
        tts_failed: ttsFailed,
        match_request_id: prismResult.requestId,
        match_model: prismResult.model,
      });
    }

    return NextResponse.json({
      safety: SAFETY_BANNER_TEXT,
      safety_localized: replyCfg.safetyMessage,
      found: enriched.length > 0,
      message: enriched.length > 0 ? null : NO_FIX_FALLBACK_TEXT,
      message_localized: enriched.length > 0 ? null : replyCfg.noFixMessage,
      urgency: prismResult.urgency,
      urgency_score: prismResult.urgencyScore,
      prism_threshold: prismResult.threshold,
      prism_request_id: prismResult.requestId,
      machine,
      matches: enriched,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
