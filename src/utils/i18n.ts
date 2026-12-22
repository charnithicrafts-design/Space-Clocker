import { VOCABULARY_DICTIONARY, type VocabularyMode, type VocabularyTerms } from './vocabulary';

/**
 * Supported UI languages for Space-Clocker.
 * Zero-dependency, offline-first dictionary aligned with People/Original modes.
 */
export type AppLanguage = 'en' | 'ta';

export const LANGUAGE_STORAGE_KEY = 'space-clocker-language';

/**
 * Tamil (spoken, approachable) translations mapped cleanly onto VocabularyTerms.
 * Kept intentionally lightweight so PGlite offline mode stays instantaneous.
 */
export const TAMIL_VOCABULARY: Record<VocabularyMode, VocabularyTerms> = {
  original: {
    navTactical: 'செயல்பாட்டுப் பிரிவு',
    navStrategic: 'திட்டமிடல் பிரிவு',
    navCommunications: 'தொடர்புகள்',
    navMomentum: 'வேகம்',
    navOrbit: 'சுற்றுப்பாதை',
    navNebula: 'நெபுலா',
    navTimeline: 'காலக்கோடு',
    navSkills: 'திறன்கள்',
    navProfile: 'சுயவிவரம்',
    navHorizon: 'எல்லை',
    navDocs: 'வழிகாட்டி',
    navTransmission: 'அறிவிப்புகள்',
    navSettings: 'அமைப்புகள்',

    momentumTitle: 'வேக இயந்திரம்',
    momentumSubtitle: 'நேரடி முன்னேற்றமும் இலக்கு வேகமும்.',
    cognitiveSyncTitle: 'கவன ஒத்திசைவு',
    activeTrajectoryTitle: 'செயலில் உள்ள பாதை',
    stellarTimelineTitle: 'விண்மீன் காலக்கோடு',
    quickAddTask: 'புதிய பணி சேர்க்க',

    orbitTitle: 'சுற்றுப்பாதை திட்டமிடல்',
    orbitSubtitle: 'தினசரி பணிகளும் ஒத்திசைவும்.',
    subOrbits: 'துணைப் பணிகள்',
    voidProtocolTitle: 'கவனச் சிதறல் தடுப்பு',
    voidProtocolSubtitle: 'நேர விரயத்தைத் தடுக்கும் பாதுகாப்பு.',
    addVoid: 'தவிர்க்க வேண்டிய பழக்கம் சேர்க்க',
    trajectorySelector: 'தேர்ந்தெடுக்கப்பட்ட இலக்கு',

    nebulaTitle: 'நெபுலா வடிவமைப்பாளர்',
    nebulaSubtitle: 'பெரிய இலக்குகளை எளிய படிகளாகப் பிரித்தல்.',
    milestonesTitle: 'முக்கிய மைல்கற்கள்',
    ambitionNew: 'புதிய இலக்கைத் தொடங்கு',

    skillsTitle: 'திறன் வரைபடம்',
    skillsSubtitle: 'திறன் முன்னேற்றமும் இடைவெளி பகுப்பாய்வும்.',
    brightStars: 'சிறந்த திறன்கள்',

    horizonTitle: 'எதிர்கால எல்லை',
    horizonSubtitle: 'முன்னேற்றப் பகுப்பாய்வும் வேக வரைபடமும்.',
    gravityWells: 'மீதமுள்ள பணிகள்',
    cryosleepRest: 'ஓய்வு நிலை',

    settingsTitle: 'கணினி அமைப்புகள்',
    pilotProfile: 'பயனர் சுயவிவரம்',
    neuralLinkTitle: 'சாதன ஒத்திசைவு',
    neuralLinkSubtitle: 'பல சாதனங்களில் தரவைப் பாதுகாப்பாக ஒத்திசைக்கவும்.',
    systemManifestTitle: 'அமைப்பு விவரம்',
    vocabularyModeTitle: 'மொழிநடைத் தேர்வு',
    vocabularyModeDesc: 'அறிவியல் சொற்கள் அல்லது எளிய அன்றாடச் சொற்களைத் தேர்ந்தெடுக்கவும்.',
    originalModeLabel: 'Original (Cosmos)',
    originalModeDesc: 'விண்வெளி சார்ந்த சொற்களுடன் கூடிய முழு அனுபவம்.',
    peopleModeLabel: 'People Mode',
    peopleModeDesc: 'அனைவரும் எளிதில் புரிந்துகொள்ளும் அன்றாடச் சொற்கள்.',
  },
  people: {
    navTactical: 'இன்றைய பணிகள்',
    navStrategic: 'பெரிய திட்டங்கள்',
    navCommunications: 'உதவி & செய்திகள்',
    navMomentum: 'முகப்பு',
    navOrbit: 'தினசரி பணிகள்',
    navNebula: 'இலக்குகள்',
    navTimeline: 'காலவரிசை',
    navSkills: 'என் திறன்கள்',
    navProfile: 'என் விவரம்',
    navHorizon: 'முன்னேற்றம்',
    navDocs: 'வழிகாட்டி',
    navTransmission: 'செய்திகள்',
    navSettings: 'அமைப்புகள்',

    momentumTitle: 'இன்றைய முன்னேற்றம்',
    momentumSubtitle: 'உங்கள் இலக்கு நோக்கிய எளிய தினசரிப் படிகள்.',
    cognitiveSyncTitle: 'கவன நிலை',
    activeTrajectoryTitle: 'தற்போதைய இலக்கு',
    stellarTimelineTitle: 'என் காலவரிசை',
    quickAddTask: 'புதிய பணி சேர்க்க',

    orbitTitle: 'இன்றைய பணிகள்',
    orbitSubtitle: 'தினசரிப் பணிகளை அமைதியாகவும் தெளிவாகவும் முடிக்கவும்.',
    subOrbits: 'சிறிய படிகள்',
    voidProtocolTitle: 'தவிர்க்க வேண்டியவை',
    voidProtocolSubtitle: 'கவனச் சிதறலைக் குறைக்க உதவும் பட்டியல்.',
    addVoid: 'தவிர்க்க வேண்டிய பழக்கம் சேர்க்க',
    trajectorySelector: 'தொடர்புடைய இலக்கு',

    nebulaTitle: 'என் இலக்குகள்',
    nebulaSubtitle: 'உங்கள் கனவுகளைச் சிறிய மைல்கற்களாக மாற்றுங்கள்.',
    milestonesTitle: 'மைல்கற்கள்',
    ambitionNew: 'புதிய இலக்கு உருவாக்கு',

    skillsTitle: 'என் திறன்கள்',
    skillsSubtitle: 'வளரும் திறன்களையும் கற்க வேண்டியவற்றையும் பாருங்கள்.',
    brightStars: 'வலுவான திறன்கள்',

    horizonTitle: 'என் வளர்ச்சி',
    horizonSubtitle: 'வாராந்திர முன்னேற்றமும் சிந்தனையும்.',
    gravityWells: 'மீதமுள்ள பணிகள்',
    cryosleepRest: 'ஓய்வு நேரம்',

    settingsTitle: 'செயலி அமைப்புகள்',
    pilotProfile: 'என் சுயவிவரம்',
    neuralLinkTitle: 'கிளவுட் ஒத்திசைவு',
    neuralLinkSubtitle: 'தொலைபேசி மற்றும் கணினியில் ஒரே தரவைப் பாதுகாப்பாக வைத்திருக்கவும்.',
    systemManifestTitle: 'செயலி விவரம்',
    vocabularyModeTitle: 'சொற்கள் நடை',
    vocabularyModeDesc: 'உங்களுக்குப் பிடித்த எளிய அல்லது விண்வெளி நடையைத் தேர்ந்தெடுக்கவும்.',
    originalModeLabel: 'Original (Cosmos)',
    originalModeDesc: 'விண்வெளி சார்ந்த சொற்களுடன் கூடிய முழு அனுபவம்.',
    peopleModeLabel: 'People Mode',
    peopleModeDesc: 'அனைவரும் எளிதில் புரிந்துகொள்ளும் அன்றாடச் சொற்கள்.',
  },
};

export function getSavedLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return stored === 'ta' ? 'ta' : 'en';
  } catch {
    return 'en';
  }
}

export function saveLanguage(lang: AppLanguage): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage quota or private-mode errors safely.
  }
}

export function getTermsForLanguage(
  mode: VocabularyMode,
  language: AppLanguage = getSavedLanguage()
): VocabularyTerms {
  if (language === 'ta') {
    return TAMIL_VOCABULARY[mode];
  }
  return VOCABULARY_DICTIONARY[mode];
}
