import { useEffect } from "react";
import { BookOpen, Home } from "lucide-react";
import { AppStrings } from "../i18n";
import { speakSingleText } from "../lib/speech";
import { Language, PageId } from "../types";
import { Mascot } from "./Mascot";
import { SpeakButton } from "./SpeakButton";

interface PlaceholderPageProps {
  mode: "exam" | "wins";
  onNavigate: (page: PageId) => void;
  language: Language;
  autoSpeakWelcome: boolean;
  speechRate: number;
  voiceURI: string;
  t: AppStrings;
}

export function PlaceholderPage({
  mode,
  onNavigate,
  language,
  autoSpeakWelcome,
  speechRate,
  voiceURI,
  t,
}: PlaceholderPageProps) {
  const isExam = mode === "exam";
  const title = isExam ? t.placeholder.examTitle : t.placeholder.winsTitle;
  const body = isExam ? t.placeholder.examBody : t.placeholder.winsBody;

  useEffect(() => {
    if (autoSpeakWelcome) {
      speakSingleText(`${title}. ${body}`, {
        lang: language,
        rate: speechRate,
        voiceURI,
      });
    }
  }, [autoSpeakWelcome, language, speechRate, voiceURI, title, body]);

  return (
    <main className="animate-page-enter mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="lexi-surface rounded-3xl border-2 p-7 text-left sm:p-10">
        <div className="mb-6">
          <Mascot size={112} wave={false} label="Lexi" />
        </div>

        <div className="flex items-center gap-3">
          <h1 className="m-0 text-balance text-[28px] font-semibold leading-[1.35] text-[#2E3440]">
            {title}
          </h1>
          <SpeakButton
            text={`${title}. ${body}`}
            lang={language}
            rate={speechRate}
            voiceURI={voiceURI}
          />
        </div>
        <p className="lexi-body-text mt-4 max-w-[60ch] text-[#2E3440]">{body}</p>
        {isExam && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-[#FAF3E3] px-5 py-3.5">
            <p className="lexi-body-text m-0 max-w-[60ch] text-[#4C566A]">
              {t.placeholder.examNote}
            </p>
            <SpeakButton
              text={t.placeholder.examNote}
              lang={language}
              rate={speechRate}
              voiceURI={voiceURI}
              compact
            />
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onNavigate("reader")}
              className="inline-flex min-h-[52px] items-center gap-2.5 rounded-2xl border-2 border-[#9FC4AA] bg-[#BFDCC8] px-6 py-3 text-[18px] font-semibold text-[#2E3440] transition-colors hover:bg-[#9FC4AA]"
            >
              <BookOpen className="h-5 w-5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
              <span>{t.placeholder.goReader}</span>
            </button>
            <SpeakButton text={t.placeholder.goReader} lang={language} compact />
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onNavigate("home")}
              className="inline-flex min-h-[52px] items-center gap-2.5 rounded-2xl border-2 border-[var(--app-border)] bg-[#FAF3E3] px-6 py-3 text-[18px] font-medium text-[#2E3440] transition-colors hover:bg-[#DCECE0]"
            >
              <Home className="h-5 w-5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
              <span>{t.placeholder.goHome}</span>
            </button>
            <SpeakButton text={t.placeholder.goHome} lang={language} compact />
          </div>
        </div>
      </div>
    </main>
  );
}
