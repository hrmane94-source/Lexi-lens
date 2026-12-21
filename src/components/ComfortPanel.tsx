import { useEffect, useRef } from "react";
import {
  PauseCircle,
  PlayCircle,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { AppStrings } from "../i18n";
import { TINT_TOKENS } from "../lib/fonts";
import {
  BgTint,
  DisplaySettings,
  EnglishFontId,
  HindiFontId,
  Language,
} from "../types";
import { FontChooser } from "./FontChooser";
import { SpeakButton } from "./SpeakButton";
import { VoicePicker } from "./VoicePicker";

interface ComfortPanelProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  language: Language;
  settings: DisplaySettings;
  onUpdateSettings: (patch: Partial<DisplaySettings>) => void;
  onResetSettings: () => void;
  onRetakeSetup: () => void;
  reduceMotion: boolean;
  onToggleReduceMotion: () => void;
  t: AppStrings;
}

const TINT_LIST: BgTint[] = ["cream", "sage", "peach"];

export function ComfortPanel({
  open,
  onOpen,
  onClose,
  language,
  settings,
  onUpdateSettings,
  onResetSettings,
  onRetakeSetup,
  reduceMotion,
  onToggleReduceMotion,
  t,
}: ComfortPanelProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <>
      {/* Always-visible floating Comfort button */}
      <div className="fixed bottom-4 right-4 z-40 flex items-center gap-1.5 sm:bottom-5 sm:right-5">
        <button
          type="button"
          onClick={onOpen}
          aria-haspopup="dialog"
          aria-expanded={open}
          className="inline-flex min-h-[52px] items-center gap-2 rounded-2xl border-2 border-[#2E3440]/25 bg-[#BFDCC8] px-5 py-2.5 text-[18px] font-semibold text-[#2E3440] shadow-sm transition-colors hover:bg-[#9FC4AA]"
        >
          <SlidersHorizontal className="h-5 w-5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
          <span>{t.controls.comfortBtn}</span>
        </button>
        <SpeakButton
          text={t.controls.comfortBtn}
          lang={language}
          rate={settings.speechRate}
          voiceURI={settings.voiceURI}
          compact
        />
      </div>

      {/* Calm Comfort Dialog Panel */}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#2E3440]/35 p-3 sm:items-center sm:p-6"
          onClick={onClose}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="comfort-dialog-title"
            onClick={(e) => e.stopPropagation()}
            className="animate-page-enter max-h-[88vh] w-full max-w-4xl overflow-y-auto rounded-3xl border-2 border-[#E5D7B7] bg-[#FAF3E3] p-5 text-left sm:p-7"
          >
            {/* Header */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#E5D7B7] pb-4">
              <div className="flex items-center gap-3">
                <h2
                  id="comfort-dialog-title"
                  className="m-0 text-[26px] font-semibold text-[#2E3440]"
                >
                  {t.comfort.title}
                </h2>
                <SpeakButton
                  text={`${t.comfort.title}. ${t.comfort.shortHint}`}
                  lang={language}
                  rate={settings.speechRate}
                  voiceURI={settings.voiceURI}
                  compact
                />
              </div>

              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#9FC4AA] bg-[#BFDCC8] px-5 py-2 text-[18px] font-semibold text-[#2E3440] transition-colors hover:bg-[#9FC4AA]"
              >
                <X className="h-5 w-5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                <span>{t.comfort.close}</span>
              </button>
            </div>

            <p className="lexi-body-text mb-5 text-[#4C566A]">
              {t.comfort.shortHint}
            </p>

            {/* Font picker */}
            <section className="mb-7 space-y-3">
              <div className="flex items-center gap-2">
                <h3 className="m-0 text-[20px] font-semibold text-[#2E3440]">
                  {t.comfort.fontTitle}
                </h3>
                <SpeakButton
                  text={t.comfort.fontTitle}
                  lang={language}
                  rate={settings.speechRate}
                  voiceURI={settings.voiceURI}
                  compact
                />
              </div>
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
                compact
              />
            </section>

            {/* Background tint */}
            <section className="mb-7 space-y-3">
              <div className="flex items-center gap-2">
                <h3 className="m-0 text-[20px] font-semibold text-[#2E3440]">
                  {t.comfort.tintTitle}
                </h3>
                <SpeakButton
                  text={t.comfort.tintTitle}
                  lang={language}
                  rate={settings.speechRate}
                  voiceURI={settings.voiceURI}
                  compact
                />
              </div>
              <div className="flex flex-wrap gap-3">
                {TINT_LIST.map((tintId) => {
                  const tokens = TINT_TOKENS[tintId];
                  const active = settings.bgTint === tintId;
                  const label = t.comfort.tints[tintId];
                  return (
                    <div key={tintId} className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => onUpdateSettings({ bgTint: tintId })}
                        style={{
                          backgroundColor: tokens.bg,
                          borderColor: active ? "#2E3440" : tokens.border,
                        }}
                        className="inline-flex min-h-[50px] items-center gap-2.5 rounded-2xl border-2 px-5 py-2.5 text-[18px] font-medium text-[#2E3440]"
                      >
                        <span
                          className="inline-block h-5 w-5 rounded-full border-2 border-[#2E3440]/45"
                          style={{ backgroundColor: tokens.surface }}
                          aria-hidden="true"
                        />
                        <span>{label}</span>
                      </button>
                      <SpeakButton text={label} lang={language} compact />
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Size & spacing sliders */}
            <section className="mb-7 grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label htmlFor="comfort-font-size" className="font-medium text-[#2E3440]">
                      {t.comfort.fontSize}
                    </label>
                    <SpeakButton text={t.comfort.fontSize} lang={language} compact />
                  </div>
                  <span className="tabular-nums font-semibold text-[#2E3440]">
                    {settings.fontSize}px
                  </span>
                </div>
                <input
                  id="comfort-font-size"
                  type="range"
                  min={18}
                  max={32}
                  step={1}
                  value={settings.fontSize}
                  onChange={(e) => onUpdateSettings({ fontSize: Number(e.target.value) })}
                  className="lexi-slider"
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label htmlFor="comfort-line-height" className="font-medium text-[#2E3440]">
                      {t.comfort.lineSpacing}
                    </label>
                    <SpeakButton text={t.comfort.lineSpacing} lang={language} compact />
                  </div>
                  <span className="tabular-nums font-semibold text-[#2E3440]">
                    {settings.lineHeight.toFixed(1)}
                  </span>
                </div>
                <input
                  id="comfort-line-height"
                  type="range"
                  min={1.6}
                  max={2.4}
                  step={0.1}
                  value={settings.lineHeight}
                  onChange={(e) => onUpdateSettings({ lineHeight: Number(e.target.value) })}
                  className="lexi-slider"
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label htmlFor="comfort-letter-space" className="font-medium text-[#2E3440]">
                      {t.comfort.letterSpacing}
                    </label>
                    <SpeakButton text={t.comfort.letterSpacing} lang={language} compact />
                  </div>
                  <span className="tabular-nums font-semibold text-[#2E3440]">
                    {settings.letterSpacing.toFixed(2)}em
                  </span>
                </div>
                <input
                  id="comfort-letter-space"
                  type="range"
                  min={0}
                  max={0.14}
                  step={0.01}
                  value={settings.letterSpacing}
                  onChange={(e) => onUpdateSettings({ letterSpacing: Number(e.target.value) })}
                  className="lexi-slider"
                />
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <label htmlFor="comfort-word-space" className="font-medium text-[#2E3440]">
                      {t.comfort.wordSpacing}
                    </label>
                    <SpeakButton text={t.comfort.wordSpacing} lang={language} compact />
                  </div>
                  <span className="tabular-nums font-semibold text-[#2E3440]">
                    {settings.wordSpacing.toFixed(2)}em
                  </span>
                </div>
                <input
                  id="comfort-word-space"
                  type="range"
                  min={0.08}
                  max={0.4}
                  step={0.02}
                  value={settings.wordSpacing}
                  onChange={(e) => onUpdateSettings({ wordSpacing: Number(e.target.value) })}
                  className="lexi-slider"
                />
              </div>
            </section>

            {/* Voice style (Calm / Cheerful / Storyteller) */}
            <section className="mb-7 rounded-2xl border-2 border-[#E5D7B7] bg-[#F3E9D2]/60 p-4">
              <VoicePicker
                language={language}
                voiceFeel={settings.voiceFeel}
                naturalVoiceEnabled={settings.naturalVoiceEnabled}
                speechRate={settings.speechRate}
                voiceURI={settings.voiceURI}
                onSelectVoiceFeel={(voiceFeel) => onUpdateSettings({ voiceFeel })}
                onToggleNaturalVoice={() =>
                  onUpdateSettings({ naturalVoiceEnabled: !settings.naturalVoiceEnabled })
                }
                t={t}
                compact
              />
            </section>

            {/* Quick switches + setup/reset actions */}
            <section className="flex flex-wrap items-center gap-3 border-t-2 border-[#E5D7B7] pt-5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={settings.autoSpeakWelcome}
                  onClick={() =>
                    onUpdateSettings({ autoSpeakWelcome: !settings.autoSpeakWelcome })
                  }
                  className={`inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 px-4 py-2 font-medium text-[#2E3440] ${
                    settings.autoSpeakWelcome
                      ? "border-[#9FC4AA] bg-[#BFDCC8]"
                      : "border-[#E5D7B7] bg-[#F3E9D2]"
                  }`}
                >
                  {settings.autoSpeakWelcome ? (
                    <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                  ) : (
                    <VolumeX className="h-5 w-5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{t.comfort.autoReadToggle}</span>
                </button>
                <SpeakButton text={t.comfort.autoReadToggle} lang={language} compact />
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={reduceMotion}
                  onClick={onToggleReduceMotion}
                  className={`inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 px-4 py-2 font-medium text-[#2E3440] ${
                    reduceMotion
                      ? "border-[#EBB89D] bg-[#F8D5C2]"
                      : "border-[#E5D7B7] bg-[#F3E9D2]"
                  }`}
                >
                  {reduceMotion ? (
                    <PauseCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                  ) : (
                    <PlayCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{t.comfort.reduceMotionToggle}</span>
                </button>
                <SpeakButton text={t.comfort.reduceMotionToggle} lang={language} compact />
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRetakeSetup();
                  }}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#EBB89D] bg-[#F8D5C2] px-4 py-2 font-medium text-[#2E3440] hover:bg-[#EBB89D]"
                >
                  <Sparkles className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{t.comfort.retakeSetup}</span>
                </button>
                <SpeakButton text={t.comfort.retakeSetup} lang={language} compact />
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onResetSettings}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#E5D7B7] bg-[#FAF3E3] px-4 py-2 font-medium text-[#2E3440] hover:bg-[#DCECE0]"
                >
                  <RotateCcw className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>{t.comfort.resetDefault}</span>
                </button>
                <SpeakButton text={t.comfort.resetDefault} lang={language} compact />
              </div>
            </section>
          </div>
        </div>
      )}
    </>
  );
}
