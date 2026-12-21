import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Languages } from "lucide-react";
import { AppStrings } from "../i18n";
import {
  COMFORT_PRESETS,
  FONT_SAMPLE_SENTENCE,
  getFontStack,
  TINT_TOKENS,
} from "../lib/fonts";
import { speakSingleText } from "../lib/speech";
import {
  DisplaySettings,
  EnglishFontId,
  HindiFontId,
  Language,
} from "../types";
import { FontChooser } from "./FontChooser";
import { Mascot } from "./Mascot";
import { SpeakButton } from "./SpeakButton";

interface ComfortSetupProps {
  language: Language;
  settings: DisplaySettings;
  onSelectLanguage: (lang: Language) => void;
  onUpdateSettings: (patch: Partial<DisplaySettings>) => void;
  onComplete: () => void;
  t: AppStrings;
}

export function ComfortSetup({
  language,
  settings,
  onSelectLanguage,
  onUpdateSettings,
  onComplete,
  t,
}: ComfortSetupProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const stepTitle =
    step === 1
      ? t.setup.step1Title
      : step === 2
        ? t.setup.step2Title
        : t.setup.step3Title;

  useEffect(() => {
    if (settings.autoSpeakWelcome) {
      speakSingleText(stepTitle, {
        lang: language,
        rate: settings.speechRate,
        voiceURI: settings.voiceURI,
      });
    }
  }, [step, stepTitle, language, settings.autoSpeakWelcome, settings.speechRate, settings.voiceURI]);

  const sample = FONT_SAMPLE_SENTENCE[language];
  const activeFontStack = getFontStack(
    language,
    settings.englishFontId,
    settings.hindiFontId
  );

  const isPresetActive = (presetId: (typeof COMFORT_PRESETS)[number]["id"]) => {
    const preset = COMFORT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return false;
    return (
      settings.bgTint === preset.bgTint &&
      Math.abs(settings.fontSize - preset.fontSize) <= 1 &&
      Math.abs(settings.lineHeight - preset.lineHeight) <= 0.1
    );
  };

  return (
    <main className="animate-page-enter mx-auto flex min-h-screen w-full max-w-5xl flex-col justify-center px-4 py-8 pb-24 sm:px-6 lg:px-8">
      <div className="lexi-surface rounded-3xl border-2 p-6 sm:p-9">
        {/* Top progress + mascot row */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Mascot size={72} wave={step === 1} label="Lexi smiling" />
            <div>
              <p className="m-0 text-[16px] font-medium text-[#4C566A]">
                {t.setup.stepLabel} {step} / 3
              </p>
              <div className="mt-1.5 flex items-center gap-2" aria-hidden="true">
                {[1, 2, 3].map((dot) => (
                  <span
                    key={dot}
                    className={`h-3 rounded-full transition-colors ${
                      dot <= step ? "w-10 bg-[#2E3440]" : "w-6 bg-[#E5D7B7]"
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onComplete}
              className="inline-flex min-h-[48px] items-center rounded-2xl border-2 border-[#E5D7B7] bg-[#FAF3E3] px-5 py-2 text-[17px] font-medium text-[#2E3440] transition-colors hover:bg-[#DCECE0]"
            >
              {t.setup.skip}
            </button>
            <SpeakButton
              text={t.setup.skip}
              lang={language}
              rate={settings.speechRate}
              voiceURI={settings.voiceURI}
              compact
            />
          </div>
        </div>

        {/* Step Heading + voice icon */}
        <div className="mb-6 flex items-center gap-3">
          <h1 className="m-0 text-balance text-[28px] font-semibold leading-[1.35] text-[#2E3440] sm:text-[32px]">
            {stepTitle}
          </h1>
          <SpeakButton
            text={stepTitle}
            lang={language}
            rate={settings.speechRate}
            voiceURI={settings.voiceURI}
          />
        </div>

        {/* Step 1: Choose language */}
        {step === 1 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div
              className={`flex items-center justify-between gap-3 rounded-3xl border-2 p-5 transition-colors ${
                language === "en"
                  ? "border-[#2E3440] bg-[#BFDCC8]"
                  : "border-[#E5D7B7] bg-[#FAF3E3] hover:bg-[#DCECE0]"
              }`}
            >
              <button
                type="button"
                aria-pressed={language === "en"}
                onClick={() => onSelectLanguage("en")}
                className="flex min-h-[92px] flex-1 items-center gap-4 text-left text-[26px] font-semibold text-[#2E3440]"
                style={{ fontFamily: '"Lexend", sans-serif' }}
              >
                <span
                  className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#FAF3E3]"
                  aria-hidden="true"
                >
                  <Languages className="h-7 w-7 text-[#2E3440]" strokeWidth={2.2} />
                </span>
                <span>English</span>
              </button>
              <SpeakButton text="English" lang="en" />
            </div>

            <div
              className={`flex items-center justify-between gap-3 rounded-3xl border-2 p-5 transition-colors ${
                language === "hi"
                  ? "border-[#2E3440] bg-[#BFDCC8]"
                  : "border-[#E5D7B7] bg-[#FAF3E3] hover:bg-[#DCECE0]"
              }`}
            >
              <button
                type="button"
                aria-pressed={language === "hi"}
                onClick={() => onSelectLanguage("hi")}
                className="flex min-h-[92px] flex-1 items-center gap-4 text-left text-[26px] font-semibold text-[#2E3440]"
                style={{ fontFamily: '"Noto Sans Devanagari", sans-serif' }}
              >
                <span
                  className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#FAF3E3]"
                  aria-hidden="true"
                >
                  <Languages className="h-7 w-7 text-[#2E3440]" strokeWidth={2.2} />
                </span>
                <span>हिन्दी</span>
              </button>
              <SpeakButton text="हिन्दी" lang="hi" />
            </div>
          </div>
        )}

        {/* Step 2: Pick your font */}
        {step === 2 && (
          <FontChooser
            language={language}
            englishFontId={settings.englishFontId}
            hindiFontId={settings.hindiFontId}
            onSelectEnglishFont={(englishFontId: EnglishFontId) =>
              onUpdateSettings({ englishFontId })
            }
            onSelectHindiFont={(hindiFontId: HindiFontId) =>
              onUpdateSettings({ hindiFontId })
            }
            speechRate={settings.speechRate}
            voiceURI={settings.voiceURI}
            noteText={t.setup.fontNote}
          />
        )}

        {/* Step 3: Pick easiest size, spacing & color tint combo */}
        {step === 3 && (
          <div
            role="radiogroup"
            aria-label={t.setup.step3Title}
            className="grid grid-cols-1 gap-4 lg:grid-cols-3"
          >
            {COMFORT_PRESETS.map((preset) => {
              const tokens = TINT_TOKENS[preset.bgTint];
              const active = isPresetActive(preset.id);
              const label = t.setup.presetLabels[preset.id];
              return (
                <div
                  key={preset.id}
                  style={{
                    backgroundColor: tokens.bg,
                    borderColor: active ? "#2E3440" : tokens.border,
                  }}
                  className="flex flex-col justify-between gap-4 rounded-3xl border-2 p-5 text-left transition-transform duration-150 hover:-translate-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[18px] font-semibold text-[#2E3440]">
                      {active && (
                        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#2E3440] text-[#FAF3E3]">
                          <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                        </span>
                      )}
                      {label}
                    </span>
                    <SpeakButton
                      text={`${label}. ${sample}`}
                      lang={language}
                      rate={settings.speechRate}
                      voiceURI={settings.voiceURI}
                      compact
                    />
                  </div>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() =>
                      onUpdateSettings({
                        bgTint: preset.bgTint,
                        fontSize: preset.fontSize,
                        letterSpacing: preset.letterSpacing,
                        wordSpacing: preset.wordSpacing,
                        lineHeight: preset.lineHeight,
                      })
                    }
                    className="flex min-h-[150px] w-full flex-col justify-center rounded-2xl p-2 text-left"
                    style={{
                      fontFamily: activeFontStack,
                      fontSize: `${preset.fontSize}px`,
                      letterSpacing: `${preset.letterSpacing}em`,
                      wordSpacing: `${preset.wordSpacing}em`,
                      lineHeight: preset.lineHeight,
                      color: "#2E3440",
                    }}
                  >
                    {sample}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Navigation footer buttons */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          {step > 1 ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep((prev) => (prev - 1) as 1 | 2)}
                className="inline-flex min-h-[54px] items-center gap-2 rounded-2xl border-2 border-[#E5D7B7] bg-[#FAF3E3] px-6 py-3 text-[19px] font-medium text-[#2E3440] transition-colors hover:bg-[#DCECE0]"
              >
                <ArrowLeft className="h-5 w-5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                <span>{t.setup.back}</span>
              </button>
              <SpeakButton text={t.setup.back} lang={language} compact />
            </div>
          ) : (
            <div />
          )}

          {step < 3 ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep((prev) => (prev + 1) as 2 | 3)}
                className="inline-flex min-h-[56px] items-center gap-2.5 rounded-2xl border-2 border-[#9FC4AA] bg-[#BFDCC8] px-8 py-3 text-[20px] font-semibold text-[#2E3440] transition-colors hover:bg-[#9FC4AA]"
              >
                <span>{t.setup.next}</span>
                <ArrowRight className="h-5 w-5 shrink-0" strokeWidth={2.4} aria-hidden="true" />
              </button>
              <SpeakButton text={t.setup.next} lang={language} compact />
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onComplete}
                className="inline-flex min-h-[56px] items-center gap-2.5 rounded-2xl border-2 border-[#9FC4AA] bg-[#BFDCC8] px-8 py-3 text-[20px] font-semibold text-[#2E3440] transition-colors hover:bg-[#9FC4AA]"
              >
                <Check className="h-5 w-5 shrink-0" strokeWidth={2.5} aria-hidden="true" />
                <span>{t.setup.done}</span>
              </button>
              <SpeakButton text={t.setup.done} lang={language} compact />
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
