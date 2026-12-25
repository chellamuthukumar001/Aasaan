// Server-only environment configuration helpers.
// NEVER import this file in client components.

export const env = {
  sarvamApiKey: () => process.env.SARVAM_API_KEY?.trim() || "",
  sarvamSttModel: () => process.env.SARVAM_STT_MODEL?.trim() || "saaras:v4",
  sarvamChatModel: () => process.env.SARVAM_CHAT_MODEL?.trim() || "sarvam-105b",
  sarvamTranslateModel: () =>
    process.env.SARVAM_TRANSLATE_MODEL?.trim() || "mayura:v1",
  sarvamTranslateFallbackModel: () =>
    process.env.SARVAM_TRANSLATE_FALLBACK_MODEL?.trim() || "sarvam-translate:v1",
  sarvamTtsModel: () => process.env.SARVAM_TTS_MODEL?.trim() || "bulbul:v4-flash",

  sessionSecret: () => {
    const configured = process.env.SESSION_SECRET?.trim();
    if (configured && configured.length >= 16) return configured;
    // Dev-only ephemeral fallback so local testing boots out of the box.
    // Production MUST set SESSION_SECRET.
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET must be set (>= 16 chars) in production.");
    }
    return "aasaan-local-dev-only-secret-change-in-prod-2026";
  },

  supabaseUrl: () => process.env.SUPABASE_URL?.trim() || "",
  supabaseServiceKey: () => process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || "",
  supabaseBucket: () => process.env.SUPABASE_STORAGE_BUCKET?.trim() || "aasaan-media",

  isSupabaseConfigured: () =>
    Boolean(
      process.env.SUPABASE_URL?.trim() &&
        process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
    ),

  autoApproveNewRepairs: () =>
    process.env.AUTO_APPROVE_NEW_REPAIRS?.trim().toLowerCase() === "true",

  appUrl: () => process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "") || "",
};
