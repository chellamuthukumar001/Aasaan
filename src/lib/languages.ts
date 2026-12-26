export const ALL_LANG_CODES = [
  "ta-IN",
  "hi-IN",
  "en-IN",
  "te-IN",
  "kn-IN",
  "ml-IN",
  "mr-IN",
  "bn-IN",
  "gu-IN",
  "pa-IN",
  "od-IN",
  "as-IN",
  "ur-IN",
  "ne-IN",
  "kok-IN",
  "ks-IN",
  "sd-IN",
  "sa-IN",
  "sat-IN",
  "mni-IN",
  "brx-IN",
  "mai-IN",
  "doi-IN",
] as const;

export type LangCode = (typeof ALL_LANG_CODES)[number];

export interface LanguageUiStrings {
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
}

export interface LanguageConfig {
  code: LangCode;
  label: string;
  nativeLabel: string;
  shortLabel: string;
  safetyMessage: string;
  noFixMessage: string;
  defaultTtsSpeaker: string;
  /** Supported directly on `mayura:v1` (the other 12 use `sarvam-translate:v1`). */
  supportsMayura: boolean;
  /** Supported on `bulbul:v4-flash` / `bulbul:v3` TTS (11 languages). */
  supportsTts: boolean;
  /** Supported on Sarvam Content Studio Dubbing (12 Indian languages). */
  supportsDubbing: boolean;
  /** Full native UI chrome vs English UI chrome with localized answers/safety. */
  hasFullUi: boolean;
  ui: LanguageUiStrings;
}

const ENGLISH_UI: LanguageUiStrings = {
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
};

function makeRegionalLang(opts: {
  code: LangCode;
  label: string;
  nativeLabel: string;
  shortLabel: string;
  safetyMessage: string;
  noFixMessage?: string;
  supportsMayura: boolean;
  supportsTts: boolean;
  supportsDubbing: boolean;
  speakerEnvKey?: string;
  defaultSpeaker?: string;
}): LanguageConfig {
  const speaker =
    (opts.speakerEnvKey && process.env[opts.speakerEnvKey]?.trim()) ||
    opts.defaultSpeaker ||
    process.env.SARVAM_TTS_SPEAKER_TA?.trim() ||
    "shubh_enhi_ads";
  return {
    code: opts.code,
    label: opts.label,
    nativeLabel: opts.nativeLabel,
    shortLabel: opts.shortLabel,
    safetyMessage: opts.safetyMessage,
    noFixMessage: opts.noFixMessage || "No past fix found, call a technician.",
    defaultTtsSpeaker: speaker,
    supportsMayura: opts.supportsMayura,
    supportsTts: opts.supportsTts,
    supportsDubbing: opts.supportsDubbing,
    hasFullUi: false,
    ui: {
      ...ENGLISH_UI,
      isolatePower: `Isolate power before any repair · ${opts.safetyMessage}`,
      translatedAudio: `Listen in ${opts.label}`,
    },
  };
}

export const SUPPORTED_LANGUAGES: Record<LangCode, LanguageConfig> = {
  // --- Primary UI Languages (full localized UI + STT + Translate + TTS + Dubbing) ---
  "ta-IN": {
    code: "ta-IN",
    label: "Tamil",
    nativeLabel: "தமிழ்",
    shortLabel: "TA",
    safetyMessage: "எந்த பழுதுபார்ப்புக்கும் முன் மின்சாரத்தை துண்டிக்கவும்.",
    noFixMessage: "முந்தைய தீர்வு கிடைக்கவில்லை, தொழில்நுட்ப வல்லுநரை அழைக்கவும்.",
    defaultTtsSpeaker:
      process.env.SARVAM_TTS_SPEAKER_TA?.trim() || "shubh_enhi_ads",
    supportsMayura: true,
    supportsTts: true,
    supportsDubbing: true,
    hasFullUi: true,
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
      isolatePower:
        "Isolate power before any repair · எந்த பழுதுபார்ப்புக்கும் முன் மின்சாரத்தை துண்டிக்கவும்",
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
    supportsMayura: true,
    supportsTts: true,
    supportsDubbing: true,
    hasFullUi: true,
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
      isolatePower:
        "Isolate power before any repair · किसी भी मरम्मत से पहले बिजली बंद करें",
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
    supportsMayura: true,
    supportsTts: true,
    supportsDubbing: true,
    hasFullUi: true,
    ui: ENGLISH_UI,
  },

  // --- Remaining 8 Core Languages (Saaras v4 + Dictate + Mayura + Bulbul TTS + Dubbing) ---
  "te-IN": makeRegionalLang({
    code: "te-IN",
    label: "Telugu",
    nativeLabel: "తెలుగు",
    shortLabel: "TE",
    safetyMessage: "ఏదైనా మరమ్మత్తుకు ముందు విద్యుత్ సరఫరాను నిలిపివేయండి.",
    noFixMessage: "పాత పరిష్కారం దొరకలేదు, టెక్నీషియన్‌ను పిలవండి.",
    supportsMayura: true,
    supportsTts: true,
    supportsDubbing: true,
    speakerEnvKey: "SARVAM_TTS_SPEAKER_TE",
  }),
  "kn-IN": makeRegionalLang({
    code: "kn-IN",
    label: "Kannada",
    nativeLabel: "ಕನ್ನಡ",
    shortLabel: "KN",
    safetyMessage: "ಯಾವುದೇ ದುರಸ್ತಿಗೆ ಮೊದಲು ವಿದ್ಯುತ್ ಸಂಪರ್ಕ ಕಡಿತಗೊಳಿಸಿ.",
    noFixMessage: "ಹಿಂದಿನ ಪರಿಹಾರ ಸಿಗಲಿಲ್ಲ, ತಂತ್ರಜ್ಞರನ್ನು ಕರೆಯಿರಿ.",
    supportsMayura: true,
    supportsTts: true,
    supportsDubbing: true,
    speakerEnvKey: "SARVAM_TTS_SPEAKER_KN",
  }),
  "ml-IN": makeRegionalLang({
    code: "ml-IN",
    label: "Malayalam",
    nativeLabel: "മലയാളം",
    shortLabel: "ML",
    safetyMessage: "ഏത് അറ്റകുറ്റപ്പണിക്കും മുമ്പ് വൈദ്യുതി വിച്ഛേദിക്കുക.",
    noFixMessage: "പഴയ പരിഹാരം ലഭിച്ചില്ല, ടെക്നീഷ്യനെ വിളിക്കുക.",
    supportsMayura: true,
    supportsTts: true,
    supportsDubbing: true,
    speakerEnvKey: "SARVAM_TTS_SPEAKER_ML",
  }),
  "mr-IN": makeRegionalLang({
    code: "mr-IN",
    label: "Marathi",
    nativeLabel: "मराठी",
    shortLabel: "MR",
    safetyMessage: "कोणत्याही दुरुस्तीपूर्वी वीजपुरवठा बंद करा.",
    noFixMessage: "मागील उपाय सापडला नाही, तंत्रज्ञाला बोलवा.",
    supportsMayura: true,
    supportsTts: true,
    supportsDubbing: true,
    speakerEnvKey: "SARVAM_TTS_SPEAKER_MR",
    defaultSpeaker: "aparna_hi_customer",
  }),
  "bn-IN": makeRegionalLang({
    code: "bn-IN",
    label: "Bengali",
    nativeLabel: "বাংলা",
    shortLabel: "BN",
    safetyMessage: "যেকোনো মেরামতের আগে বিদ্যুৎ সংযোগ বিচ্ছিন্ন করুন।",
    noFixMessage: "পূর্বের সমাধান পাওয়া যায়নি, টেকনিশিয়ানকে ডাকুন।",
    supportsMayura: true,
    supportsTts: true,
    supportsDubbing: true,
    speakerEnvKey: "SARVAM_TTS_SPEAKER_BN",
  }),
  "gu-IN": makeRegionalLang({
    code: "gu-IN",
    label: "Gujarati",
    nativeLabel: "ગુજરાતી",
    shortLabel: "GU",
    safetyMessage: "કોઈપણ સમારકામ પહેલાં વીજળી બંધ કરો.",
    noFixMessage: "અગાઉનો ઉકેલ મળ્યો નથી, ટેકનિશિયનને બોલાવો.",
    supportsMayura: true,
    supportsTts: true,
    supportsDubbing: true,
    speakerEnvKey: "SARVAM_TTS_SPEAKER_GU",
  }),
  "pa-IN": makeRegionalLang({
    code: "pa-IN",
    label: "Punjabi",
    nativeLabel: "ਪੰਜਾਬੀ",
    shortLabel: "PA",
    safetyMessage: "ਕਿਸੇ ਵੀ ਮੁਰੰਮਤ ਤੋਂ ਪਹਿਲਾਂ ਬਿਜਲੀ ਬੰਦ ਕਰੋ।",
    noFixMessage: "ਪਹਿਲਾ ਹੱਲ ਨਹੀਂ ਮਿਲਿਆ, ਟੈਕਨੀਸ਼ੀਅਨ ਨੂੰ ਬੁਲਾਓ।",
    supportsMayura: true,
    supportsTts: true,
    supportsDubbing: true,
    speakerEnvKey: "SARVAM_TTS_SPEAKER_PA",
  }),
  "od-IN": makeRegionalLang({
    code: "od-IN",
    label: "Odia",
    nativeLabel: "ଓଡ଼ିଆ",
    shortLabel: "OD",
    safetyMessage: "କୌଣସି ମରାମତି ପୂର୍ବରୁ ବିଦ୍ୟୁତ୍ ବିଚ୍ଛିନ୍ନ କରନ୍ତୁ।",
    noFixMessage: "ପୂର୍ବ ସମାଧାନ ମିଳିଲା ନାହିଁ, ଟେକ୍ନିସିଆନ୍‌ଙ୍କୁ ଡାକନ୍ତୁ।",
    supportsMayura: true,
    supportsTts: true,
    supportsDubbing: true,
    speakerEnvKey: "SARVAM_TTS_SPEAKER_OD",
  }),

  // --- Remaining 12 Scheduled Indian Languages (Saaras v4 + Dictate + Sarvam-Translate) ---
  "as-IN": makeRegionalLang({
    code: "as-IN",
    label: "Assamese",
    nativeLabel: "অসমীয়া",
    shortLabel: "AS",
    safetyMessage: "যিকোনো মেৰামতিৰ আগতে বিদ্যুৎ সংযোগ বিচ্ছিন্ন কৰক।",
    supportsMayura: false,
    supportsTts: false,
    supportsDubbing: true,
  }),
  "ur-IN": makeRegionalLang({
    code: "ur-IN",
    label: "Urdu",
    nativeLabel: "اردو",
    shortLabel: "UR",
    safetyMessage: "کسی بھی مرمت سے پہلے بجلی بند کر دیں۔",
    supportsMayura: false,
    supportsTts: false,
    supportsDubbing: false,
  }),
  "ne-IN": makeRegionalLang({
    code: "ne-IN",
    label: "Nepali",
    nativeLabel: "नेपाली",
    shortLabel: "NE",
    safetyMessage: "कुनै पनि मर्मत अघि बिजुली बन्द गर्नुहोस्।",
    supportsMayura: false,
    supportsTts: false,
    supportsDubbing: false,
  }),
  "kok-IN": makeRegionalLang({
    code: "kok-IN",
    label: "Konkani",
    nativeLabel: "कोंकणी",
    shortLabel: "KOK",
    safetyMessage: "Isolate power before any repair.",
    supportsMayura: false,
    supportsTts: false,
    supportsDubbing: false,
  }),
  "ks-IN": makeRegionalLang({
    code: "ks-IN",
    label: "Kashmiri",
    nativeLabel: "कॉशुर / کٲشُر",
    shortLabel: "KS",
    safetyMessage: "Isolate power before any repair.",
    supportsMayura: false,
    supportsTts: false,
    supportsDubbing: false,
  }),
  "sd-IN": makeRegionalLang({
    code: "sd-IN",
    label: "Sindhi",
    nativeLabel: "سنڌي",
    shortLabel: "SD",
    safetyMessage: "Isolate power before any repair.",
    supportsMayura: false,
    supportsTts: false,
    supportsDubbing: false,
  }),
  "sa-IN": makeRegionalLang({
    code: "sa-IN",
    label: "Sanskrit",
    nativeLabel: "संस्कृतम्",
    shortLabel: "SA",
    safetyMessage: "Isolate power before any repair.",
    supportsMayura: false,
    supportsTts: false,
    supportsDubbing: false,
  }),
  "sat-IN": makeRegionalLang({
    code: "sat-IN",
    label: "Santali",
    nativeLabel: "ᱥᱟᱱᱛᱟᱲᱤ",
    shortLabel: "SAT",
    safetyMessage: "Isolate power before any repair.",
    supportsMayura: false,
    supportsTts: false,
    supportsDubbing: false,
  }),
  "mni-IN": makeRegionalLang({
    code: "mni-IN",
    label: "Manipuri",
    nativeLabel: "মৈতৈলোন্",
    shortLabel: "MNI",
    safetyMessage: "Isolate power before any repair.",
    supportsMayura: false,
    supportsTts: false,
    supportsDubbing: false,
  }),
  "brx-IN": makeRegionalLang({
    code: "brx-IN",
    label: "Bodo",
    nativeLabel: "बड़ो",
    shortLabel: "BRX",
    safetyMessage: "Isolate power before any repair.",
    supportsMayura: false,
    supportsTts: false,
    supportsDubbing: false,
  }),
  "mai-IN": makeRegionalLang({
    code: "mai-IN",
    label: "Maithili",
    nativeLabel: "मैथिली",
    shortLabel: "MAI",
    safetyMessage: "Isolate power before any repair.",
    supportsMayura: false,
    supportsTts: false,
    supportsDubbing: false,
  }),
  "doi-IN": makeRegionalLang({
    code: "doi-IN",
    label: "Dogri",
    nativeLabel: "डोगरी",
    shortLabel: "DOI",
    safetyMessage: "Isolate power before any repair.",
    supportsMayura: false,
    supportsTts: false,
    supportsDubbing: false,
  }),
};

export const LANGUAGE_LIST: LanguageConfig[] = ALL_LANG_CODES.map(
  (code) => SUPPORTED_LANGUAGES[code]
);

export const QUICK_HEADER_LANGUAGES: LanguageConfig[] = [
  SUPPORTED_LANGUAGES["ta-IN"],
  SUPPORTED_LANGUAGES["hi-IN"],
  SUPPORTED_LANGUAGES["en-IN"],
];

export const getDubbingLanguages = (): LanguageConfig[] =>
  LANGUAGE_LIST.filter((l) => l.supportsDubbing);

export const getTtsLanguages = (): LanguageConfig[] =>
  LANGUAGE_LIST.filter((l) => l.supportsTts);

const LANG_CODE_SET = new Set<string>(ALL_LANG_CODES);

export const SAFETY_BANNER_TEXT = "Isolate power before any repair";
export const NO_FIX_FALLBACK_TEXT = "No past fix found, call a technician.";

export function isValidLang(code: string | null | undefined): code is LangCode {
  if (!code) return false;
  // Normalize Dictate/Dubbing Odia code back to canonical REST `od-IN`
  if (code === "or-IN") return false;
  return LANG_CODE_SET.has(code);
}

/** Normalize incoming Sarvam API language codes (`or-IN` -> `od-IN`). */
export function normalizeLangCode(code: string | null | undefined): LangCode | null {
  if (!code) return null;
  if (code === "or-IN") return "od-IN";
  return isValidLang(code) ? code : null;
}

/** Per docs.sarvam.ai: Dictate requires `or-IN` for Odia (REST STT/TTS/Translate use `od-IN`). */
export function toDictateLangCode(code: string): string {
  return code === "od-IN" ? "or-IN" : code;
}

/** Per docs.sarvam.ai: Content Studio Dubbing requires `or-IN` for Odia. */
export function toDubbingLangCode(code: string): string {
  return code === "od-IN" ? "or-IN" : code;
}

export function getLangConfig(code: string | null | undefined): LanguageConfig {
  const norm = normalizeLangCode(code);
  if (norm) return SUPPORTED_LANGUAGES[norm];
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
