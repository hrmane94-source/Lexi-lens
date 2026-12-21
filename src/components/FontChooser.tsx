import { Check } from "lucide-react";
import {
  ENGLISH_FONTS,
  FONT_SAMPLE_SENTENCE,
  HINDI_FONTS,
} from "../lib/fonts";
import { EnglishFontId, HindiFontId, Language } from "../types";
import { SpeakButton } from "./SpeakButton";

interface FontChooserProps {
  language: Language;
  englishFontId: EnglishFontId;
  hindiFontId: HindiFontId;
  onSelectEnglishFont: (id: EnglishFontId) => void;
  onSelectHindiFont: (id: HindiFontId) => void;
  speechRate?: number;
  voiceURI?: string;
  noteText: string;
  compact?: boolean;
}

export function FontChooser({
  language,
  englishFontId,
  hindiFontId,
  onSelectEnglishFont,
  onSelectHindiFont,
  speechRate = 0.9,
  voiceURI,
  noteText,
  compact = false,
}: FontChooserProps) {
  const sample = FONT_SAMPLE_SENTENCE[language];
  const options = language === "hi" ? HINDI_FONTS : ENGLISH_FONTS;
  const activeId = language === "hi" ? hindiFontId : englishFontId;

  const handleSelect = (id: EnglishFontId | HindiFontId) => {
    if (language === "hi") {
      onSelectHindiFont(id as HindiFontId);
    } else {
      onSelectEnglishFont(id as EnglishFontId);
    }
  };

  return (
    <div className="space-y-4">
      <div
        role="radiogroup"
        aria-label={language === "hi" ? "फ़ॉन्ट चुनें" : "Choose a font"}
        className={`grid grid-cols-1 gap-3 ${
          compact ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"
        }`}
      >
        {options.map((font) => {
          const isSelected = activeId === font.id;
          return (
            <div
              key={font.id}
              className={`relative flex items-start justify-between gap-2 rounded-3xl border-2 p-4 text-left transition-colors ${
                isSelected
                  ? "border-[#2E3440] bg-[#BFDCC8]"
                  : "border-[#E5D7B7] bg-[#FAF3E3] hover:bg-[#DCECE0]"
              }`}
            >
              <button
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => handleSelect(font.id)}
                className="flex min-h-[96px] flex-1 flex-col items-start justify-between gap-2 rounded-2xl p-1 text-left"
                style={{ fontFamily: font.stack }}
              >
                <div className="flex w-full items-center gap-2">
                  <span
                    className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                      isSelected
                        ? "border-[#2E3440] bg-[#FAF3E3] text-[#2E3440]"
                        : "border-[#4C566A]/50 bg-transparent"
                    }`}
                    aria-hidden="true"
                  >
                    {isSelected && <Check className="h-4 w-4" strokeWidth={2.5} />}
                  </span>
                  <span
                    className="text-[19px] font-semibold leading-[1.35] text-[#2E3440]"
                    style={{ fontFamily: font.stack }}
                  >
                    {font.label}
                  </span>
                </div>

                <p
                  className="m-0 text-left text-[18px] leading-[1.7] text-[#2E3440]"
                  style={{ fontFamily: font.stack }}
                >
                  {sample}
                </p>
              </button>

              <SpeakButton
                text={`${font.label}. ${sample}`}
                lang={language}
                rate={speechRate}
                voiceURI={voiceURI}
                compact
                ariaLabel={
                  language === "hi"
                    ? `${font.label} उदाहरण सुनें`
                    : `Hear sample in ${font.label}`
                }
              />
            </div>
          );
        })}
      </div>

      <div className="flex items-start gap-3">
        <p className="lexi-body-text m-0 max-w-[65ch] text-[#4C566A]">
          {noteText}
        </p>
        <SpeakButton
          text={noteText}
          lang={language}
          rate={speechRate}
          voiceURI={voiceURI}
          compact
        />
      </div>
    </div>
  );
}
