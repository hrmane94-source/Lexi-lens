import {
  AlignLeft,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  SlidersHorizontal,
  Square,
  Volume2,
} from "lucide-react";
import { AppStrings } from "../i18n";
import { TINT_TOKENS } from "../lib/fonts";
import { BgTint, DisplaySettings, Language } from "../types";
import { SpeakButton } from "./SpeakButton";
import { VoicePicker } from "./VoicePicker";

interface ReaderControlsProps {
  settings: DisplaySettings;
  onUpdateSettings: (patch: Partial<DisplaySettings>) => void;
  onResetSettings: () => void;
  panelOpen: boolean;
  onTogglePanel: () => void;
  speechSupported: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  onPlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onReplay: () => void;
  hasPlayedOnce: boolean;
  usingFallbackVoice: boolean;
  matchingVoices: SpeechSynthesisVoice[];
  uiLanguage: Language;
  textLanguage: Language;
  syllablesLoading: boolean;
  t: AppStrings;
}

const TINT_LIST: BgTint[] = ["cream", "sage", "peach"];

export function ReaderControls({
  settings,
  onUpdateSettings,
  onResetSettings,
  panelOpen,
  onTogglePanel,
  speechSupported,
  isSpeaking,
  isPaused,
  onPlay,
  onPause,
  onResume,
  onStop,
  onReplay,
  hasPlayedOnce,
  usingFallbackVoice,
  matchingVoices,
  uiLanguage,
  textLanguage,
  syllablesLoading,
  t,
}: ReaderControlsProps) {
  return (
    <div className="space-y-4">
      {/* Primary reading action bar */}
      <div className="lexi-surface flex flex-wrap items-center gap-3 rounded-3xl border-2 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {!isSpeaking && !isPaused && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onPlay}
                disabled={!speechSupported}
                className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl border-2 border-[#9FC4AA] bg-[#BFDCC8] px-5 py-2.5 text-[18px] font-semibold text-[#2E3440] transition-colors hover:bg-[#9FC4AA] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Play className="h-5 w-5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                <span>{t.reader.listenControls.readAloud}</span>
              </button>
              <SpeakButton text={t.reader.listenControls.readAloud} lang={uiLanguage} compact />
            </div>
          )}

          {isSpeaking && !isPaused && (
            <button
              type="button"
              onClick={onPause}
              className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl border-2 border-[#EBB89D] bg-[#F8D5C2] px-5 py-2.5 text-[18px] font-semibold text-[#2E3440] transition-colors hover:bg-[#EBB89D]"
            >
              <Pause className="h-5 w-5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
              <span>{t.reader.listenControls.pause}</span>
            </button>
          )}

          {isPaused && (
            <button
              type="button"
              onClick={onResume}
              className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl border-2 border-[#9FC4AA] bg-[#BFDCC8] px-5 py-2.5 text-[18px] font-semibold text-[#2E3440] transition-colors hover:bg-[#9FC4AA]"
            >
              <Play className="h-5 w-5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
              <span>{t.reader.listenControls.resume}</span>
            </button>
          )}

          {(isSpeaking || isPaused) && (
            <button
              type="button"
              onClick={onStop}
              className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-bg)] px-4 py-2.5 text-[17px] font-medium text-[#2E3440] transition-colors hover:bg-[#DCECE0]"
            >
              <Square className="h-4 w-4 shrink-0" strokeWidth={2.4} aria-hidden="true" />
              <span>{t.reader.listenControls.stop}</span>
            </button>
          )}

          {hasPlayedOnce && (
            <button
              type="button"
              onClick={onReplay}
              className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-bg)] px-4 py-2.5 text-[17px] font-medium text-[#2E3440] transition-colors hover:bg-[#DCECE0]"
            >
              <RotateCcw className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
              <span>{t.screen.card.replay}</span>
            </button>
          )}
        </div>

        {/* Quick toggles */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onUpdateSettings({ lineFocus: !settings.lineFocus })}
              aria-pressed={settings.lineFocus}
              className={`inline-flex min-h-[50px] items-center gap-2 rounded-2xl border-2 px-4 py-2.5 text-[17px] font-medium transition-colors ${
                settings.lineFocus
                  ? "border-[#9FC4AA] bg-[#BFDCC8] text-[#2E3440]"
                  : "border-[var(--app-border)] bg-[var(--app-bg)] text-[#2E3440] hover:bg-[#DCECE0]"
              }`}
            >
              <AlignLeft className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>{t.reader.displayControls.lineFocus}</span>
            </button>
            <SpeakButton text={t.reader.displayControls.lineFocus} lang={uiLanguage} compact />
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onUpdateSettings({ syllableMode: !settings.syllableMode })}
              aria-pressed={settings.syllableMode}
              className={`inline-flex min-h-[50px] items-center gap-2 rounded-2xl border-2 px-4 py-2.5 text-[17px] font-medium transition-colors ${
                settings.syllableMode
                  ? "border-[#9FC4AA] bg-[#BFDCC8] text-[#2E3440]"
                  : "border-[var(--app-border)] bg-[var(--app-bg)] text-[#2E3440] hover:bg-[#DCECE0]"
              }`}
            >
              {syllablesLoading ? (
                <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <Scissors className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
              )}
              <span>{t.reader.displayControls.syllables}</span>
            </button>
            <SpeakButton text={t.reader.displayControls.syllables} lang={uiLanguage} compact />
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onTogglePanel}
              aria-expanded={panelOpen}
              className={`inline-flex min-h-[50px] items-center gap-2 rounded-2xl border-2 px-4 py-2.5 text-[17px] font-medium transition-colors ${
                panelOpen
                  ? "border-[#EBB89D] bg-[#F8D5C2] text-[#2E3440]"
                  : "border-[var(--app-border)] bg-[var(--app-bg)] text-[#2E3440] hover:bg-[#FAE7DC]"
              }`}
            >
              <SlidersHorizontal className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>
                {panelOpen ? t.reader.displayControls.close : t.reader.displayControls.open}
              </span>
            </button>
            <SpeakButton text={t.reader.displayControls.open} lang={uiLanguage} compact />
          </div>
        </div>

        {!speechSupported && !settings.naturalVoiceEnabled && (
          <p className="lexi-body-text w-full text-[#4C566A]">
            {t.reader.listenControls.noVoiceHint}
          </p>
        )}
        {usingFallbackVoice && (
          <p className="m-0 w-full text-[15px] text-[#4C566A]">
            {t.voices.browserFallbackNote}
          </p>
        )}
        {usingFallbackVoice && speechSupported && textLanguage === "hi" && matchingVoices.length === 0 && (
          <p className="lexi-body-text w-full text-[#4C566A]">
            {t.reader.listenControls.noHindiVoiceHint}
          </p>
        )}
      </div>

      {/* Expandable Display + Voice Controls Panel */}
      {panelOpen && (
        <section
          aria-label={t.reader.displayControls.title}
          className="lexi-surface rounded-3xl border-2 p-5 sm:p-6"
        >
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="m-0 text-[20px] font-semibold text-[#2E3440]">
                {t.reader.displayControls.title}
              </h2>
              <SpeakButton text={t.reader.displayControls.title} lang={uiLanguage} compact />
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onResetSettings}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-bg)] px-4 py-2 text-[16px] font-medium text-[#2E3440] transition-colors hover:bg-[#DCECE0]"
              >
                <RotateCcw className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                <span>{t.reader.displayControls.resetBtn}</span>
              </button>
              <SpeakButton text={t.reader.displayControls.resetBtn} lang={uiLanguage} compact />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {/* Background Tint */}
            <div className="md:col-span-2">
              <div className="mb-2.5 flex items-center gap-2">
                <span className="font-medium text-[#2E3440]">
                  {t.reader.displayControls.bgTint}
                </span>
                <SpeakButton text={t.reader.displayControls.bgTint} lang={uiLanguage} compact />
              </div>
              <div className="flex flex-wrap gap-3">
                {TINT_LIST.map((tintId) => {
                  const tokens = TINT_TOKENS[tintId];
                  const active = settings.bgTint === tintId;
                  const label = t.reader.displayControls.tints[tintId];
                  return (
                    <div key={tintId} className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ bgTint: tintId })}
                        aria-pressed={active}
                        style={{
                          backgroundColor: tokens.bg,
                          borderColor: active ? "#2E3440" : tokens.border,
                        }}
                        className="inline-flex min-h-[50px] items-center gap-2.5 rounded-2xl border-2 px-5 py-2.5 text-[17px] font-medium text-[#2E3440]"
                      >
                        <span
                          className="inline-block h-5 w-5 rounded-full border-2 border-[#2E3440]/40"
                          style={{ backgroundColor: tokens.surface }}
                          aria-hidden="true"
                        />
                        <span>{label}</span>
                      </button>
                      <SpeakButton text={label} lang={uiLanguage} compact />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Font size */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label htmlFor="lexi-font-size" className="font-medium text-[#2E3440]">
                    {t.reader.displayControls.fontSize}
                  </label>
                  <SpeakButton text={t.reader.displayControls.fontSize} lang={uiLanguage} compact />
                </div>
                <span className="tabular-nums font-semibold text-[#2E3440]">
                  {settings.fontSize}px
                </span>
              </div>
              <input
                id="lexi-font-size"
                type="range"
                min={18}
                max={32}
                step={1}
                value={settings.fontSize}
                onChange={(e) => onUpdateSettings({ fontSize: Number(e.target.value) })}
                className="lexi-slider"
              />
            </div>

            {/* Line spacing */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label htmlFor="lexi-line-height" className="font-medium text-[#2E3440]">
                    {t.reader.displayControls.lineSpacing}
                  </label>
                  <SpeakButton text={t.reader.displayControls.lineSpacing} lang={uiLanguage} compact />
                </div>
                <span className="tabular-nums font-semibold text-[#2E3440]">
                  {settings.lineHeight.toFixed(1)}
                </span>
              </div>
              <input
                id="lexi-line-height"
                type="range"
                min={1.6}
                max={2.4}
                step={0.1}
                value={settings.lineHeight}
                onChange={(e) => onUpdateSettings({ lineHeight: Number(e.target.value) })}
                className="lexi-slider"
              />
            </div>

            {/* Letter spacing */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label htmlFor="lexi-letter-space" className="font-medium text-[#2E3440]">
                    {t.reader.displayControls.letterSpacing}
                  </label>
                  <SpeakButton text={t.reader.displayControls.letterSpacing} lang={uiLanguage} compact />
                </div>
                <span className="tabular-nums font-semibold text-[#2E3440]">
                  {settings.letterSpacing.toFixed(2)}em
                </span>
              </div>
              <input
                id="lexi-letter-space"
                type="range"
                min={0}
                max={0.14}
                step={0.01}
                value={settings.letterSpacing}
                onChange={(e) => onUpdateSettings({ letterSpacing: Number(e.target.value) })}
                className="lexi-slider"
              />
            </div>

            {/* Word spacing */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label htmlFor="lexi-word-space" className="font-medium text-[#2E3440]">
                    {t.reader.displayControls.wordSpacing}
                  </label>
                  <SpeakButton text={t.reader.displayControls.wordSpacing} lang={uiLanguage} compact />
                </div>
                <span className="tabular-nums font-semibold text-[#2E3440]">
                  {settings.wordSpacing.toFixed(2)}em
                </span>
              </div>
              <input
                id="lexi-word-space"
                type="range"
                min={0.08}
                max={0.4}
                step={0.02}
                value={settings.wordSpacing}
                onChange={(e) => onUpdateSettings({ wordSpacing: Number(e.target.value) })}
                className="lexi-slider"
              />
            </div>

            {/* Speech speed */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="lexi-speech-rate"
                    className="flex items-center gap-2 font-medium text-[#2E3440]"
                  >
                    <Volume2 className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span>{t.reader.listenControls.speed}</span>
                  </label>
                  <SpeakButton text={t.reader.listenControls.speed} lang={uiLanguage} compact />
                </div>
                <span className="tabular-nums font-semibold text-[#2E3440]">
                  {settings.speechRate.toFixed(1)}x
                </span>
              </div>
              <input
                id="lexi-speech-rate"
                type="range"
                min={0.6}
                max={1.4}
                step={0.1}
                value={settings.speechRate}
                onChange={(e) => onUpdateSettings({ speechRate: Number(e.target.value) })}
                className="lexi-slider"
              />
            </div>

            {/* Voice selector (browser fallback) */}
            <div>
              <div className="mb-2 flex items-center gap-2">
                <label htmlFor="lexi-voice-select" className="font-medium text-[#2E3440]">
                  {t.reader.listenControls.voice}
                </label>
                <SpeakButton text={t.reader.listenControls.voice} lang={uiLanguage} compact />
              </div>
              <select
                id="lexi-voice-select"
                value={settings.voiceURI}
                onChange={(e) => onUpdateSettings({ voiceURI: e.target.value })}
                className="min-h-[50px] w-full rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-bg)] px-4 py-2 text-[17px] text-[#2E3440]"
              >
                <option value="">{t.reader.listenControls.voiceAuto}</option>
                {matchingVoices.map((voice) => (
                  <option key={voice.voiceURI} value={voice.voiceURI}>
                    {voice.name} ({voice.lang})
                  </option>
                ))}
              </select>
            </div>

            {/* Natural Voice presets & previews */}
            <div className="border-t-2 border-[var(--app-border)] pt-4 md:col-span-2">
              <VoicePicker
                language={uiLanguage}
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
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
