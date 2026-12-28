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

  // #2 WhatsApp Business Cloud API / Wati (optional)
  whatsappToken: () => process.env.WHATSAPP_ACCESS_TOKEN?.trim() || "",
  whatsappPhoneNumberId: () => process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || "",
  whatsappVerifyToken: () => process.env.WHATSAPP_VERIFY_TOKEN?.trim() || "",
  whatsappAppSecret: () => process.env.WHATSAPP_APP_SECRET?.trim() || "",
  isWhatsappConfigured: () =>
    Boolean(
      process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
        process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()
    ),

  watiApiKey: () => process.env.WATI_API_KEY?.trim() || "",
  watiBaseUrl: () =>
    (process.env.WATI_BASE_URL?.trim() || "https://live-mt-server.wati.io/api/ext/v3").replace(
      /\/$/,
      ""
    ),
  watiSandboxMode: () =>
    process.env.WATI_SANDBOX_MODE?.trim().toLowerCase() === "true",
  watiWebhookSecret: () => process.env.WATI_WEBHOOK_SECRET?.trim() || "",
  watiDefaultWorkshopCode: () =>
    process.env.WATI_DEFAULT_WORKSHOP_CODE?.trim().toUpperCase() || "SHK01",
  isWatiConfigured: () => Boolean(process.env.WATI_API_KEY?.trim()),

  // #3 Digest & Cron (optional)
  cronSecret: () => process.env.CRON_SECRET?.trim() || "",
  resendApiKey: () => process.env.RESEND_API_KEY?.trim() || "",
  resendFrom: () =>
    process.env.RESEND_FROM?.trim() || "Aasaan Digest <digest@aasaan.app>",

  // #19 Billing (Razorpay, optional)
  razorpayKeyId: () => process.env.RAZORPAY_KEY_ID?.trim() || "",
  razorpayKeySecret: () => process.env.RAZORPAY_KEY_SECRET?.trim() || "",
  razorpayWebhookSecret: () => process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || "",
  isRazorpayConfigured: () =>
    Boolean(
      process.env.RAZORPAY_KEY_ID?.trim() &&
        process.env.RAZORPAY_KEY_SECRET?.trim()
    ),

  // #22 Monitoring (optional)
  sentryDsn: () => process.env.SENTRY_DSN?.trim() || "",
};
