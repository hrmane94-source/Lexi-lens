import { Language } from "../types";
import { SpeakButton } from "./SpeakButton";

interface FooterProps {
  text: string;
  language: Language;
  speechRate?: number;
  voiceURI?: string;
}

export function Footer({ text, language, speechRate, voiceURI }: FooterProps) {
  return (
    <footer className="lexi-page-bg mt-auto border-t-2 border-[var(--app-border)] pb-24 sm:pb-6">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-6 pr-20 sm:px-6 sm:pr-44 lg:px-8">
        <p className="lexi-body-text m-0 max-w-[65ch] text-[#4C566A]">{text}</p>
        <SpeakButton
          text={text}
          lang={language}
          rate={speechRate}
          voiceURI={voiceURI}
          compact
        />
      </div>
    </footer>
  );
}
