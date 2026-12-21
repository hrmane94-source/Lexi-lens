export type Language = "en" | "hi";

export type PageId = "home" | "reader" | "exam" | "wins";

export type BgTint = "cream" | "sage" | "peach";

export type EnglishFontId =
  | "lexend"
  | "atkinson"
  | "andika"
  | "comic-neue"
  | "opendyslexic"
  | "standard-sans";

export type HindiFontId =
  | "noto-hindi"
  | "hind"
  | "mukta"
  | "baloo";

export interface DisplaySettings {
  englishFontId: EnglishFontId;
  hindiFontId: HindiFontId;
  fontSize: number; // 18 - 32
  letterSpacing: number; // 0 - 0.14 (em)
  wordSpacing: number; // 0.08 - 0.40 (em)
  lineHeight: number; // 1.6 - 2.4
  bgTint: BgTint;
  lineFocus: boolean;
  syllableMode: boolean;
  speechRate: number; // 0.6 - 1.4
  voiceURI: string; // "" for auto language match
  autoSpeakWelcome: boolean;
}

export interface WordToken {
  id: string;
  text: string;
  isWord: boolean;
  wordIndex: number; // -1 if punctuation/space
  charStart: number;
  charEnd: number;
  paragraphIndex: number;
  sentence: string;
}

export interface WordMeaningState {
  word: string;
  wordIndex: number;
  sentence: string;
  status: "loading" | "ready" | "error";
  meaning: string;
  error?: string;
}

export interface LocalReadingStats {
  totalMinutes: number;
  wordsTapped: string[];
  longestSessionSeconds: number;
  sessions: Array<{
    date: string; // YYYY-MM-DD
    seconds: number;
    wpm: number;
  }>;
}

export type SyllableMap = Record<string, string[]>;
