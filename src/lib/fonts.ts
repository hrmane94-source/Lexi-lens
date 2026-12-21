import { BgTint, EnglishFontId, HindiFontId, Language } from "../types";

export interface FontOption {
  id: EnglishFontId | HindiFontId;
  label: string;
  stack: string;
}

export const ENGLISH_FONTS: Array<FontOption & { id: EnglishFontId }> = [
  {
    id: "lexend",
    label: "Lexend",
    stack: '"Lexend", "Noto Sans Devanagari", sans-serif',
  },
  {
    id: "atkinson",
    label: "Atkinson Hyperlegible",
    stack: '"Atkinson Hyperlegible", "Noto Sans Devanagari", sans-serif',
  },
  {
    id: "andika",
    label: "Andika",
    stack: '"Andika", "Noto Sans Devanagari", sans-serif',
  },
  {
    id: "comic-neue",
    label: "Comic Neue",
    stack: '"Comic Neue", "Noto Sans Devanagari", sans-serif',
  },
  {
    id: "opendyslexic",
    label: "OpenDyslexic",
    stack: '"OpenDyslexic", "Noto Sans Devanagari", sans-serif',
  },
  {
    id: "standard-sans",
    label: "Standard Sans",
    stack: 'Verdana, Arial, "Noto Sans Devanagari", sans-serif',
  },
];

export const HINDI_FONTS: Array<FontOption & { id: HindiFontId }> = [
  {
    id: "noto-hindi",
    label: "Noto Sans Devanagari",
    stack: '"Noto Sans Devanagari", "Lexend", sans-serif',
  },
  {
    id: "hind",
    label: "Hind",
    stack: '"Hind", "Lexend", sans-serif',
  },
  {
    id: "mukta",
    label: "Mukta",
    stack: '"Mukta", "Lexend", sans-serif',
  },
  {
    id: "baloo",
    label: "Baloo 2",
    stack: '"Baloo 2", "Lexend", sans-serif',
  },
];

export const FONT_SAMPLE_SENTENCE: Record<Language, string> = {
  en: "Soft sunlight warms the quiet reading room.",
  hi: "सुबह की हल्की धूप शांत कमरे को रोशन करती है।",
};

export interface TintTokens {
  id: BgTint;
  bg: string;
  surface: string;
  surfaceDeep: string;
  border: string;
  dimOverlay: string;
}

export const TINT_TOKENS: Record<BgTint, TintTokens> = {
  cream: {
    id: "cream",
    bg: "#FAF3E3",
    surface: "#F3E9D2",
    surfaceDeep: "#E9DDBE",
    border: "#E5D7B7",
    dimOverlay: "rgba(250, 243, 227, 0.72)",
  },
  sage: {
    id: "sage",
    bg: "#E5F0E8",
    surface: "#D6E7DB",
    surfaceDeep: "#C5DEC9",
    border: "#9FC4AA",
    dimOverlay: "rgba(229, 240, 232, 0.72)",
  },
  peach: {
    id: "peach",
    bg: "#FAE8DE",
    surface: "#F4DACB",
    surfaceDeep: "#EECCBA",
    border: "#E5B49A",
    dimOverlay: "rgba(250, 232, 222, 0.72)",
  },
};

export interface ComfortPreset {
  id: "calm-cream" | "airy-sage" | "big-peach";
  bgTint: BgTint;
  fontSize: number;
  letterSpacing: number;
  wordSpacing: number;
  lineHeight: number;
}

export const COMFORT_PRESETS: ComfortPreset[] = [
  {
    id: "calm-cream",
    bgTint: "cream",
    fontSize: 19,
    letterSpacing: 0.05,
    wordSpacing: 0.16,
    lineHeight: 1.8,
  },
  {
    id: "airy-sage",
    bgTint: "sage",
    fontSize: 22,
    letterSpacing: 0.07,
    wordSpacing: 0.22,
    lineHeight: 2.0,
  },
  {
    id: "big-peach",
    bgTint: "peach",
    fontSize: 25,
    letterSpacing: 0.09,
    wordSpacing: 0.28,
    lineHeight: 2.2,
  },
];

export function getFontStack(
  language: Language,
  englishFontId: EnglishFontId,
  hindiFontId: HindiFontId
): string {
  if (language === "hi") {
    return (
      HINDI_FONTS.find((f) => f.id === hindiFontId)?.stack ?? HINDI_FONTS[0].stack
    );
  }
  return (
    ENGLISH_FONTS.find((f) => f.id === englishFontId)?.stack ??
    ENGLISH_FONTS[0].stack
  );
}
