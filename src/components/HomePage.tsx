import { useEffect } from "react";
import { BookOpen, ClipboardList, Trophy } from "lucide-react";
import { AppStrings } from "../i18n";
import { speakSingleText } from "../lib/speech";
import { Language, PageId } from "../types";
import { Mascot } from "./Mascot";
import { SpeakButton } from "./SpeakButton";

interface HomePageProps {
  onNavigate: (page: PageId) => void;
  language: Language;
  autoSpeakWelcome: boolean;
  speechRate: number;
  voiceURI: string;
  t: AppStrings;
}

export function HomePage({
  onNavigate,
  language,
  autoSpeakWelcome,
  speechRate,
  voiceURI,
  t,
}: HomePageProps) {
  useEffect(() => {
    if (autoSpeakWelcome) {
      speakSingleText(`${t.home.greetingTitle} ${t.home.greetingSub}`, {
        lang: language,
        rate: speechRate,
        voiceURI,
      });
    }
  }, [autoSpeakWelcome, language, speechRate, voiceURI, t.home.greetingTitle, t.home.greetingSub]);

  return (
    <main className="animate-page-enter mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
      <div className="flex flex-col items-start gap-8 md:flex-row md:items-center md:gap-12">
        <div className="shrink-0">
          <Mascot size={184} wave label="Lexi" />
        </div>

        <div className="flex flex-col gap-3 text-left">
          <div className="flex items-center gap-3">
            <h1 className="m-0 text-balance text-[clamp(2rem,4vw,2.75rem)] font-semibold leading-[1.3] text-[#2E3440]">
              {t.home.greetingTitle}
            </h1>
            <SpeakButton
              text={`${t.home.greetingTitle} ${t.home.greetingSub}`}
              lang={language}
              rate={speechRate}
              voiceURI={voiceURI}
            />
          </div>
          <p className="lexi-body-text m-0 max-w-[55ch] text-[#4C566A]">
            {t.home.greetingSub}
          </p>
        </div>
      </div>

      {/* Four big action cards with speaker icons */}
      <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
        <div className="lexi-card-shadow flex items-center gap-2 rounded-3xl border-2 border-[#9FC4AA] bg-[#BFDCC8] p-2.5 transition-transform duration-200 hover:-translate-y-0.5">
          <button
            type="button"
            onClick={() => onNavigate("reader")}
            className="flex min-h-[82px] flex-1 items-center gap-4 rounded-2xl px-4 py-3 text-left text-[22px] font-semibold text-[#2E3440]"
          >
            <span
              className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#FAF3E3]"
              aria-hidden="true"
            >
              <BookOpen className="h-7 w-7 text-[#2E3440]" strokeWidth={2.2} />
            </span>
            <span>{t.home.startReading}</span>
          </button>
          <SpeakButton
            text={t.home.startReading}
            lang={language}
            rate={speechRate}
            voiceURI={voiceURI}
          />
        </div>

        <div className="lexi-card-shadow flex items-center gap-2 rounded-3xl border-2 border-[#9FC4AA] bg-[#DCECE0] p-2.5 transition-transform duration-200 hover:-translate-y-0.5">
          <button
            type="button"
            onClick={() => onNavigate("screen")}
            className="flex min-h-[82px] flex-1 items-center gap-4 rounded-2xl px-4 py-3 text-left text-[22px] font-semibold text-[#2E3440]"
          >
            <span
              className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#FAF3E3]"
              aria-hidden="true"
            >
              <Mascot size={52} wave={false} magnifyingGlass label="" />
            </span>
            <span>{t.home.readScreen}</span>
          </button>
          <SpeakButton
            text={t.home.readScreen}
            lang={language}
            rate={speechRate}
            voiceURI={voiceURI}
          />
        </div>

        <div className="lexi-card-shadow flex items-center gap-2 rounded-3xl border-2 border-[var(--app-border)] bg-[var(--app-surface)] p-2.5 transition-transform duration-200 hover:-translate-y-0.5">
          <button
            type="button"
            onClick={() => onNavigate("exam")}
            className="flex min-h-[82px] flex-1 items-center gap-4 rounded-2xl px-4 py-3 text-left text-[22px] font-semibold text-[#2E3440]"
          >
            <span
              className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#FAF3E3]"
              aria-hidden="true"
            >
              <ClipboardList className="h-7 w-7 text-[#2E3440]" strokeWidth={2.2} />
            </span>
            <span>{t.home.examMode}</span>
          </button>
          <SpeakButton
            text={t.home.examMode}
            lang={language}
            rate={speechRate}
            voiceURI={voiceURI}
          />
        </div>

        <div className="lexi-card-shadow flex items-center gap-2 rounded-3xl border-2 border-[#EBB89D] bg-[#F8D5C2] p-2.5 transition-transform duration-200 hover:-translate-y-0.5">
          <button
            type="button"
            onClick={() => onNavigate("wins")}
            className="flex min-h-[82px] flex-1 items-center gap-4 rounded-2xl px-4 py-3 text-left text-[22px] font-semibold text-[#2E3440]"
          >
            <span
              className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#FAF3E3]"
              aria-hidden="true"
            >
              <Trophy className="h-7 w-7 text-[#2E3440]" strokeWidth={2.2} />
            </span>
            <span>{t.home.myWins}</span>
          </button>
          <SpeakButton
            text={t.home.myWins}
            lang={language}
            rate={speechRate}
            voiceURI={voiceURI}
          />
        </div>
      </div>
    </main>
  );
}
