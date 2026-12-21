import { Volume2 } from "lucide-react";
import { Language } from "../types";
import { speakSingleText } from "../lib/speech";

interface SpeakButtonProps {
  text: string;
  lang: Language;
  rate?: number;
  voiceURI?: string;
  ariaLabel?: string;
  compact?: boolean;
  className?: string;
}

export function SpeakButton({
  text,
  lang,
  rate = 0.9,
  voiceURI,
  ariaLabel,
  compact = false,
  className = "",
}: SpeakButtonProps) {
  const handleSpeak = () => {
    speakSingleText(text, { lang, rate, voiceURI });
  };

  return (
    <button
      type="button"
      onClick={handleSpeak}
      aria-label={ariaLabel ?? (lang === "hi" ? `सुनें: ${text}` : `Hear: ${text}`)}
      title={lang === "hi" ? `सुनें: ${text}` : `Hear: ${text}`}
      className={`inline-flex shrink-0 items-center justify-center rounded-xl border-2 border-[#E5D7B7] bg-[#FAF3E3] text-[#2E3440] transition-colors hover:bg-[#BFDCC8] ${
        compact ? "h-10 w-10 min-h-[40px] min-w-[40px]" : "h-11 w-11 min-h-[44px] min-w-[44px]"
      } ${className}`}
    >
      <Volume2 className={compact ? "h-4 w-4" : "h-5 w-5"} strokeWidth={2.2} aria-hidden="true" />
    </button>
  );
}
