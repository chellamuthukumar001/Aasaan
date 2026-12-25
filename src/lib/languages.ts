export type LangCode = "ta-IN" | "hi-IN" | "en-IN";

export interface LanguageConfig {
  code: LangCode;
  label: string;
  nativeLabel: string;
  shortLabel: string;
  safetyMessage: string;
  noFixMessage: string;
  defaultTtsSpeaker: string;
  ui: {
    appName: string;
    tagline: string;
    recordFix: string;
    recordSub: string;
    askAasaan: string;
    askSub: string;
    machinesQr: string;
    ownerApproval: string;
    consentTitle: string;
    consentBody: string;
    consentButton: string;
    isolatePower: string;
    noFixFound: string;
    escalateFault: string;
    escalatedDone: string;
    originalAudio: string;
    translatedAudio: string;
    listenAnswer: string;
    typeInstead: string;
    recordAgain: string;
    retryUpload: string;
    confirmSave: string;
    sampleBadge: string;
  };
}

export const SUPPORTED_LANGUAGES: Record<LangCode, LanguageConfig> = {
  "ta-IN": {
    code: "ta-IN",
    label: "Tamil",
    nativeLabel: "தமிழ்",
    shortLabel: "TA",
    safetyMessage: "எந்த பழுதுபார்ப்புக்கும் முன் மின்சாரத்தை துண்டிக்கவும்.",
    noFixMessage: "முந்தைய தீர்வு கிடைக்கவில்லை, தொழில்நுட்ப வல்லுநரை அழைக்கவும்.",
    defaultTtsSpeaker:
      process.env.SARVAM_TTS_SPEAKER_TA?.trim() || "shubh_enhi_ads",
    ui: {
      appName: "ஆசான்",
      tagline: "பட்டறை குரல் அறிவு வங்கி",
      recordFix: "தீர்வைப் பதிவு செய்",
      recordSub: "குரல் மூலம் பழுதுபார்ப்பைச் சேமி",
      askAasaan: "ஆசானிடம் கேள்",
      askSub: "சொல்லிக் கேள், உன் மொழியில் கேள்",
      machinesQr: "இயந்திரங்கள் & QR",
      ownerApproval: "உரிமையாளர் ஒப்புதல்",
      consentTitle: "குரல் பதிவு அனுமதி",
      consentBody:
        "இந்தப் பட்டறையின் பழுதுபார்ப்பு அறிவைச் சேமிக்க மட்டுமே உங்கள் குரல் பதிவு செய்யப்பட்டு சேமிக்கப்படும். தனிப்பட்ட உரையாடல் பேச வேண்டாம்.",
      consentButton: "சம்மதம் — பதிவு தொடங்கு",
      isolatePower: "Isolate power before any repair · எந்த பழுதுபார்ப்புக்கும் முன் மின்சாரத்தை துண்டிக்கவும்",
      noFixFound: "No past fix found, call a technician.",
      escalateFault: "தொழில்நுட்ப வல்லுநருக்கு அறிவி",
      escalatedDone: "திறந்த கோளாறாகப் பதிவு செய்யப்பட்டது",
      originalAudio: "அசல் குரல்",
      translatedAudio: "மொழிபெயர்ப்பு குரல்",
      listenAnswer: "பதிலைக் கேள்",
      typeInstead: "தட்டச்சு செய்",
      recordAgain: "மீண்டும் பதிவு செய்",
      retryUpload: "மீண்டும் முயற்சி",
      confirmSave: "உறுதி செய்து சேமி",
      sampleBadge: "மாதிரி தரவு",
    },
  },
  "hi-IN": {
    code: "hi-IN",
    label: "Hindi",
    nativeLabel: "हिन्दी",
    shortLabel: "HI",
    safetyMessage: "किसी भी मरम्मत से पहले बिजली बंद कर दें।",
    noFixMessage: "कोई पुराना समाधान नहीं मिला, तकनीशियन को बुलाएं।",
    defaultTtsSpeaker:
      process.env.SARVAM_TTS_SPEAKER_HI?.trim() || "aparna_hi_customer",
    ui: {
      appName: "आसान",
      tagline: "वर्कशॉप आवाज़ ज्ञान बैंक",
      recordFix: "मरम्मत रिकॉर्ड करें",
      recordSub: "बोलकर सही तरीका सेव करें",
      askAasaan: "आसान से पूछें",
      askSub: "अपनी भाषा में बोलें और सुनें",
      machinesQr: "मशीनें और QR",
      ownerApproval: "मालिक मंज़ूरी",
      consentTitle: "आवाज़ रिकॉर्ड करने की अनुमति",
      consentBody:
        "आपकी आवाज़ केवल इस वर्कशॉप की मरम्मत जानकारी बचाने के लिए रिकॉर्ड और स्टोर की जाएगी। कृपया निजी जानकारी न बोलें।",
      consentButton: "मैं सहमत हूँ — शुरू करें",
      isolatePower: "Isolate power before any repair · किसी भी मरम्मत से पहले बिजली बंद करें",
      noFixFound: "No past fix found, call a technician.",
      escalateFault: "तकनीशियन को सूचना भेजें",
      escalatedDone: "ओपन फ़ॉल्ट में दर्ज हो गया",
      originalAudio: "मूल आवाज़",
      translatedAudio: "हिन्दी में सुनें",
      listenAnswer: "जवाब सुनें",
      typeInstead: "लिखकर पूछें",
      recordAgain: "फिर से रिकॉर्ड करें",
      retryUpload: "फिर कोशिश करें",
      confirmSave: "पुष्टि करें और सेव करें",
      sampleBadge: "सैंपल डेटा",
    },
  },
  "en-IN": {
    code: "en-IN",
    label: "English",
    nativeLabel: "English",
    shortLabel: "EN",
    safetyMessage: "Isolate power before any repair.",
    noFixMessage: "No past fix found, call a technician.",
    defaultTtsSpeaker:
      process.env.SARVAM_TTS_SPEAKER_EN?.trim() || "simran_en_customer",
    ui: {
      appName: "Aasaan",
      tagline: "Workshop Voice Knowledge Bank",
      recordFix: "Record a Fix",
      recordSub: "Save a repair by speaking (max 30s)",
      askAasaan: "Ask Aasaan",
      askSub: "Describe the fault, hear approved fixes",
      machinesQr: "Machines & QR",
      ownerApproval: "Owner Approval",
      consentTitle: "Voice Recording Consent",
      consentBody:
        "Your voice will be recorded and stored only to preserve this workshop's repair knowledge. Avoid speaking personal information.",
      consentButton: "I Agree — Start",
      isolatePower: "Isolate power before any repair",
      noFixFound: "No past fix found, call a technician.",
      escalateFault: "Flag as Open Fault for Technician",
      escalatedDone: "Logged as Open Fault",
      originalAudio: "Original Audio",
      translatedAudio: "Listen in English",
      listenAnswer: "Play Answer",
      typeInstead: "Type Instead",
      recordAgain: "Record Again",
      retryUpload: "Retry",
      confirmSave: "Confirm & Save",
      sampleBadge: "SAMPLE DATA",
    },
  },
};

export const LANGUAGE_LIST: LanguageConfig[] = [
  SUPPORTED_LANGUAGES["ta-IN"],
  SUPPORTED_LANGUAGES["hi-IN"],
  SUPPORTED_LANGUAGES["en-IN"],
];

export const SAFETY_BANNER_TEXT = "Isolate power before any repair";
export const NO_FIX_FALLBACK_TEXT = "No past fix found, call a technician.";

export function isValidLang(code: string | null | undefined): code is LangCode {
  return code === "ta-IN" || code === "hi-IN" || code === "en-IN";
}

export function getLangConfig(code: string | null | undefined): LanguageConfig {
  if (isValidLang(code)) return SUPPORTED_LANGUAGES[code];
  return SUPPORTED_LANGUAGES["en-IN"];
}

// Common Indian shop-floor terms passed dynamically into Saaras v4 `keyterms`
export const BASE_WORKSHOP_KEYTERMS = [
  "bearing",
  "spindle",
  "coolant",
  "relay",
  "MCB",
  "contactor",
  "lathe",
  "CNC",
  "compressor",
  "conveyor",
  "hydraulic",
  "pneumatic",
  "seal",
  "belt",
  "pulley",
  "gearbox",
  "sensor",
  "fuse",
  "servo",
  "inverter",
  "VFD",
  "torque",
  "RPM",
  "valve",
  "solenoid",
  "thermostat",
  "filter",
  "nozzle",
];
