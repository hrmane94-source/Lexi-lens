import { useState } from "react";
import { Check, Loader2, Play, Square, Volume2, VolumeX } from "lucide-react";
import { AppStrings } from "../i18n";
import { naturalVoice } from "../lib/naturalVoice";
import { Language, VoiceFeel } from "../types";

interface VoicePickerProps {
  language: Language;
  voiceFeel: VoiceFeel;
  naturalVoiceEnabled: boolean;
  speechRate: number;
  voiceURI?: string;
  onSelectVoiceFeel: (feel: VoiceFeel) => void;
  onToggleNaturalVoice: () => void;
  t: AppStrings;
  compact?: boolean;
}

const VOICE_FEELS: VoiceFeel[] = ["calm", "cheerful", "storyteller"];

export function VoicePicker({
  language,
  voiceFeel,
  naturalVoiceEnabled,
  speechRate,
  voiceURI,
  onSelectVoiceFeel,
  onToggleNaturalVoice,
  t,
  compact = false,
}: VoicePickerProps) {
  const [previewingFeel, setPreviewingFeel] = useState<VoiceFeel | null>(null);
  const [loadingFeel, setLoadingFeel] = useState<VoiceFeel | null>(null);
  const [usedFallback, setUsedFallback] = useState(false);

  const handlePreview = (feel: VoiceFeel) => {
    if (previewingFeel === feel || loadingFeel === feel) {
      naturalVoice.stop();
      setPreviewingFeel(null);
      setLoadingFeel(null);
      return;
    }

    const sample = t.voices.previewSamples[feel];
    setLoadingFeel(feel);
    setPreviewingFeel(null);
    setUsedFallback(false);

    void naturalVoice.play({
      text: sample,
      lang: language,
      voiceFeel: feel,
      rate: speechRate,
      naturalVoiceEnabled,
      voiceURI,
      callbacks: {
        onStateChange: (state) => {
          if (state === "loading") {
            setLoadingFeel(feel);
          } else if (state === "playing") {
            setLoadingFeel(null);
            setPreviewingFeel(feel);
          } else if (state === "idle") {
            setLoadingFeel(null);
            setPreviewingFeel(null);
          }
        },
        onFallbackChange: (fallback) => {
          setUsedFallback(fallback);
        },
        onEnd: () => {
          setLoadingFeel(null);
          setPreviewingFeel(null);
        },
      },
    });
  };

  return (
    <div className="space-y-3 text-left">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="m-0 text-[18px] font-semibold text-[#2E3440]">
            {t.voices.title}
          </p>
          <p className="m-0 mt-0.5 text-[15px] text-[#4C566A]">
            {usedFallback ? t.voices.browserFallbackNote : t.voices.naturalHint}
          </p>
        </div>

        <button
          type="button"
          aria-pressed={naturalVoiceEnabled}
          onClick={onToggleNaturalVoice}
          className={`inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border-2 px-4 py-2 text-[16px] font-medium text-[#2E3440] transition-colors duration-200 ${
            naturalVoiceEnabled
              ? "border-[#9FC4AA] bg-[#BFDCC8]"
              : "border-[var(--app-border)] bg-[var(--app-bg)]"
          }`}
        >
          {naturalVoiceEnabled ? (
            <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          ) : (
            <VolumeX className="h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          <span>{t.voices.naturalToggle}</span>
        </button>
      </div>

      <div
        role="radiogroup"
        aria-label={t.voices.title}
        className={`grid grid-cols-1 gap-3 ${compact ? "sm:grid-cols-3" : "md:grid-cols-3"}`}
      >
        {VOICE_FEELS.map((feel) => {
          const active = voiceFeel === feel;
          const isLoading = loadingFeel === feel;
          const isPlaying = previewingFeel === feel;
          const label = t.voices.feels[feel];

          return (
            <div
              key={feel}
              className={`lexi-card-shadow flex items-center justify-between gap-2 rounded-2xl border-2 p-2.5 transition-colors duration-200 ${
                active
                  ? "border-[#2E3440] bg-[#BFDCC8]"
                  : "border-[var(--app-border)] bg-[var(--app-bg)] hover:bg-[#DCECE0]"
              }`}
            >
              <button
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelectVoiceFeel(feel)}
                className="flex min-h-[48px] flex-1 items-center gap-2.5 rounded-xl px-2 py-1 text-left text-[17px] font-semibold text-[#2E3440]"
              >
                <span
                  className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                    active
                      ? "border-[#2E3440] bg-[#FAF3E3] text-[#2E3440]"
                      : "border-[#4C566A]/45"
                  }`}
                  aria-hidden="true"
                >
                  {active && <Check className="h-4 w-4" strokeWidth={2.5} />}
                </span>
                <span className="whitespace-nowrap">{label}</span>
              </button>

              <button
                type="button"
                onClick={() => handlePreview(feel)}
                aria-label={`${t.voices.preview}: ${label}`}
                className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-[var(--app-border)] bg-[#FAF3E3] px-3.5 py-2 text-[15px] font-medium text-[#2E3440] transition-colors duration-200 hover:bg-[#F8D5C2]"
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : isPlaying ? (
                  <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4 shrink-0" aria-hidden="true" />
                )}
                <span>{t.voices.preview}</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
