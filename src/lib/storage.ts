import {
  DisplaySettings,
  EnglishFontId,
  HindiFontId,
  Language,
  LocalReadingStats,
  TapTriggerCount,
  VoiceFeel,
} from "../types";

const KEYS = {
  language: "lexilens_language_v1",
  settings: "lexilens_display_settings_v1",
  reduceMotion: "lexilens_reduce_motion_v1",
  draftText: "lexilens_reader_text_v1",
  stats: "lexilens_stats_v1",
  setupDone: "lexilens_setup_done_v1",
};

const VALID_ENGLISH_FONTS = new Set<EnglishFontId>([
  "lexend",
  "atkinson",
  "andika",
  "comic-neue",
  "opendyslexic",
  "standard-sans",
]);

const VALID_HINDI_FONTS = new Set<HindiFontId>([
  "noto-hindi",
  "hind",
  "mukta",
  "baloo",
]);

const VALID_VOICE_FEELS = new Set<VoiceFeel>(["calm", "cheerful", "storyteller"]);

export const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  englishFontId: "lexend",
  hindiFontId: "noto-hindi",
  fontSize: 19,
  letterSpacing: 0.05,
  wordSpacing: 0.16,
  lineHeight: 1.8,
  bgTint: "cream",
  lineFocus: false,
  syllableMode: false,
  speechRate: 0.9,
  voiceURI: "",
  voiceFeel: "calm",
  naturalVoiceEnabled: true,
  screenTapCount: 2,
  autoSpeakWelcome: false,
};

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function loadSetupDone(): boolean {
  return safeGet(KEYS.setupDone) === "true";
}

export function saveSetupDone(done: boolean): void {
  safeSet(KEYS.setupDone, String(done));
}

export function loadLanguage(): Language {
  const stored = safeGet(KEYS.language);
  return stored === "hi" ? "hi" : "en";
}

export function saveLanguage(lang: Language): void {
  safeSet(KEYS.language, lang);
}

export function loadDisplaySettings(): DisplaySettings {
  const raw = safeGet(KEYS.settings);
  if (!raw) return DEFAULT_DISPLAY_SETTINGS;
  try {
    const parsed = JSON.parse(raw) as Partial<DisplaySettings>;
    const tapCount: TapTriggerCount =
      parsed.screenTapCount === 1 || parsed.screenTapCount === 2 || parsed.screenTapCount === 3
        ? parsed.screenTapCount
        : 2;
    return {
      englishFontId:
        typeof parsed.englishFontId === "string" &&
        VALID_ENGLISH_FONTS.has(parsed.englishFontId as EnglishFontId)
          ? (parsed.englishFontId as EnglishFontId)
          : DEFAULT_DISPLAY_SETTINGS.englishFontId,
      hindiFontId:
        typeof parsed.hindiFontId === "string" &&
        VALID_HINDI_FONTS.has(parsed.hindiFontId as HindiFontId)
          ? (parsed.hindiFontId as HindiFontId)
          : DEFAULT_DISPLAY_SETTINGS.hindiFontId,
      fontSize:
        typeof parsed.fontSize === "number"
          ? Math.min(32, Math.max(18, parsed.fontSize))
          : DEFAULT_DISPLAY_SETTINGS.fontSize,
      letterSpacing:
        typeof parsed.letterSpacing === "number"
          ? Math.min(0.14, Math.max(0, parsed.letterSpacing))
          : DEFAULT_DISPLAY_SETTINGS.letterSpacing,
      wordSpacing:
        typeof parsed.wordSpacing === "number"
          ? Math.min(0.4, Math.max(0.08, parsed.wordSpacing))
          : DEFAULT_DISPLAY_SETTINGS.wordSpacing,
      lineHeight:
        typeof parsed.lineHeight === "number"
          ? Math.min(2.4, Math.max(1.6, parsed.lineHeight))
          : DEFAULT_DISPLAY_SETTINGS.lineHeight,
      bgTint:
        parsed.bgTint === "sage" || parsed.bgTint === "peach" || parsed.bgTint === "cream"
          ? parsed.bgTint
          : "cream",
      lineFocus: Boolean(parsed.lineFocus),
      syllableMode: Boolean(parsed.syllableMode),
      speechRate:
        typeof parsed.speechRate === "number"
          ? Math.min(1.4, Math.max(0.6, parsed.speechRate))
          : DEFAULT_DISPLAY_SETTINGS.speechRate,
      voiceURI: typeof parsed.voiceURI === "string" ? parsed.voiceURI : "",
      voiceFeel:
        typeof parsed.voiceFeel === "string" &&
        VALID_VOICE_FEELS.has(parsed.voiceFeel as VoiceFeel)
          ? (parsed.voiceFeel as VoiceFeel)
          : DEFAULT_DISPLAY_SETTINGS.voiceFeel,
      naturalVoiceEnabled:
        typeof parsed.naturalVoiceEnabled === "boolean"
          ? parsed.naturalVoiceEnabled
          : DEFAULT_DISPLAY_SETTINGS.naturalVoiceEnabled,
      screenTapCount: tapCount,
      autoSpeakWelcome: Boolean(parsed.autoSpeakWelcome),
    };
  } catch {
    return DEFAULT_DISPLAY_SETTINGS;
  }
}

export function saveDisplaySettings(settings: DisplaySettings): void {
  safeSet(KEYS.settings, JSON.stringify(settings));
}

export function loadReduceMotion(): boolean {
  const stored = safeGet(KEYS.reduceMotion);
  if (stored === "true") return true;
  if (stored === "false") return false;
  if (typeof window !== "undefined" && window.matchMedia) {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  return false;
}

export function saveReduceMotion(value: boolean): void {
  safeSet(KEYS.reduceMotion, String(value));
}

export function loadDraftText(): string {
  return safeGet(KEYS.draftText) ?? "";
}

export function saveDraftText(text: string): void {
  safeSet(KEYS.draftText, text);
}

export function recordWordTapped(word: string): void {
  const clean = word.trim().toLowerCase();
  if (!clean) return;
  const stats = loadStats();
  if (!stats.wordsTapped.includes(clean)) {
    stats.wordsTapped = [...stats.wordsTapped.slice(-499), clean];
    safeSet(KEYS.stats, JSON.stringify(stats));
  }
}

export function recordReadingSeconds(seconds: number, wordCount: number): void {
  if (seconds < 5) return;
  const stats = loadStats();
  const today = new Date().toISOString().slice(0, 10);
  const wpm = Math.max(20, Math.min(350, Math.round((wordCount / Math.max(seconds, 1)) * 60)));
  stats.totalMinutes = Math.round((stats.totalMinutes + seconds / 60) * 10) / 10;
  stats.longestSessionSeconds = Math.max(stats.longestSessionSeconds, Math.round(seconds));
  stats.sessions = [
    ...stats.sessions.slice(-59),
    { date: today, seconds: Math.round(seconds), wpm },
  ];
  safeSet(KEYS.stats, JSON.stringify(stats));
}

export function loadStats(): LocalReadingStats {
  const raw = safeGet(KEYS.stats);
  if (!raw) {
    return {
      totalMinutes: 0,
      wordsTapped: [],
      longestSessionSeconds: 0,
      sessions: [],
    };
  }
  try {
    const parsed = JSON.parse(raw) as Partial<LocalReadingStats>;
    return {
      totalMinutes: typeof parsed.totalMinutes === "number" ? parsed.totalMinutes : 0,
      wordsTapped: Array.isArray(parsed.wordsTapped) ? parsed.wordsTapped : [],
      longestSessionSeconds:
        typeof parsed.longestSessionSeconds === "number" ? parsed.longestSessionSeconds : 0,
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    };
  } catch {
    return {
      totalMinutes: 0,
      wordsTapped: [],
      longestSessionSeconds: 0,
      sessions: [],
    };
  }
}
