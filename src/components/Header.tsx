import { useState } from "react";
import {
  BookOpen,
  ClipboardList,
  Home,
  Languages,
  Menu,
  PauseCircle,
  PlayCircle,
  Search,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { AppStrings } from "../i18n";
import { Language, PageId } from "../types";
import { SpeakButton } from "./SpeakButton";

interface HeaderProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  language: Language;
  onToggleLanguage: (lang: Language) => void;
  reduceMotion: boolean;
  onToggleReduceMotion: () => void;
  autoSpeakWelcome: boolean;
  onToggleAutoSpeak: () => void;
  speechRate: number;
  voiceURI: string;
  t: AppStrings;
}

export function Header({
  activePage,
  onNavigate,
  language,
  onToggleLanguage,
  reduceMotion,
  onToggleReduceMotion,
  autoSpeakWelcome,
  onToggleAutoSpeak,
  speechRate,
  voiceURI,
  t,
}: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems: Array<{ id: PageId; label: string; icon: typeof Home }> = [
    { id: "home", label: t.nav.home, icon: Home },
    { id: "reader", label: t.nav.reader, icon: BookOpen },
    { id: "screen", label: t.nav.screen, icon: Search },
    { id: "exam", label: t.nav.exam, icon: ClipboardList },
    { id: "wins", label: t.nav.wins, icon: Trophy },
  ];

  const handleNav = (id: PageId) => {
    onNavigate(id);
    setMenuOpen(false);
  };

  return (
    <header className="lexi-page-bg w-full border-b-2 border-[var(--app-border)]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand */}
        <button
          type="button"
          onClick={() => handleNav("home")}
          className="flex min-h-[48px] shrink-0 items-center gap-2.5 rounded-2xl px-2 py-1 text-left transition-colors hover:bg-[var(--app-surface)]"
          aria-label="LexiLens"
        >
          <span
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F8D5C2] text-[#2E3440]"
            aria-hidden="true"
          >
            <BookOpen className="h-5 w-5" strokeWidth={2.25} />
          </span>
          <span className="whitespace-nowrap text-[20px] font-bold text-[#2E3440]">
            {t.appName}
          </span>
        </button>

        {/* Desktop navigation (1-word labels + icon + subtle speak icon) */}
        <nav className="hidden items-center gap-1 md:flex xl:gap-1.5" aria-label="Main">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <div key={item.id} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleNav(item.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`inline-flex min-h-[48px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl px-2.5 py-2 text-[15px] font-medium transition-colors lg:px-3 lg:text-[16px] xl:px-3.5 xl:text-[17px] ${
                    isActive
                      ? "bg-[#BFDCC8] text-[#2E3440]"
                      : "text-[#2E3440] hover:bg-[var(--app-surface)]"
                  }`}
                >
                  <Icon className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
                <SpeakButton
                  text={item.label}
                  lang={language}
                  rate={speechRate}
                  voiceURI={voiceURI}
                  compact
                  className="hidden 2xl:inline-flex"
                />
              </div>
            );
          })}
        </nav>

        {/* Right utility controls (desktop) */}
        <div className="hidden items-center gap-2 lg:flex">
          <div
            className="inline-flex min-h-[48px] items-center rounded-2xl bg-[var(--app-surface)] p-1"
            role="group"
            aria-label={t.controls.languageSwitchAria}
          >
            <button
              type="button"
              onClick={() => onToggleLanguage("en")}
              aria-pressed={language === "en"}
              className={`min-h-[40px] whitespace-nowrap rounded-xl px-3 py-1.5 text-[16px] font-medium transition-colors ${
                language === "en"
                  ? "bg-[#BFDCC8] text-[#2E3440]"
                  : "text-[#4C566A] hover:text-[#2E3440]"
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onToggleLanguage("hi")}
              aria-pressed={language === "hi"}
              className={`min-h-[40px] whitespace-nowrap rounded-xl px-3 py-1.5 text-[16px] font-medium transition-colors ${
                language === "hi"
                  ? "bg-[#BFDCC8] text-[#2E3440]"
                  : "text-[#4C566A] hover:text-[#2E3440]"
              }`}
            >
              हिन्दी
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleAutoSpeak}
            aria-pressed={autoSpeakWelcome}
            aria-label={autoSpeakWelcome ? t.controls.voiceAuto : t.controls.voiceMuted}
            title={autoSpeakWelcome ? t.controls.voiceAuto : t.controls.voiceMuted}
            className={`inline-flex min-h-[48px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl border-2 px-3 py-2 text-[16px] font-medium transition-colors ${
              autoSpeakWelcome
                ? "border-[#9FC4AA] bg-[#BFDCC8] text-[#2E3440]"
                : "border-[var(--app-border)] bg-[var(--app-surface)] text-[#2E3440]"
            }`}
          >
            {autoSpeakWelcome ? (
              <Volume2 className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
            ) : (
              <VolumeX className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
            )}
            <span className="hidden xl:inline">
              {autoSpeakWelcome ? t.controls.voiceAuto : t.controls.voiceMuted}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleReduceMotion}
            aria-pressed={reduceMotion}
            aria-label={reduceMotion ? t.controls.motionOff : t.controls.motionOn}
            title={reduceMotion ? t.controls.motionOff : t.controls.motionOn}
            className={`inline-flex min-h-[48px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl border-2 px-3 py-2 text-[16px] font-medium transition-colors ${
              reduceMotion
                ? "border-[#EBB89D] bg-[#F8D5C2] text-[#2E3440]"
                : "border-[var(--app-border)] bg-[var(--app-surface)] text-[#2E3440]"
            }`}
          >
            {reduceMotion ? (
              <PauseCircle className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
            ) : (
              <PlayCircle className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
            )}
            <span>{t.controls.reduceMotion}</span>
          </button>
        </div>

        {/* Tablet/Mobile quick language + menu */}
        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={() => onToggleLanguage(language === "en" ? "hi" : "en")}
            aria-label={t.controls.languageSwitchAria}
            className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl bg-[var(--app-surface)] px-3.5 py-2 text-[16px] font-medium text-[#2E3440] transition-colors hover:bg-[#BFDCC8]"
          >
            <Languages className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>{language === "en" ? "हिन्दी" : "EN"}</span>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? t.nav.menuClose : t.nav.menuOpen}
            className="inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl bg-[#BFDCC8] px-3.5 py-2 text-[16px] font-medium text-[#2E3440] transition-colors hover:bg-[#9FC4AA]"
          >
            {menuOpen ? (
              <X className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {menuOpen ? t.nav.menuClose : t.nav.menuOpen}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile / Tablet expanded menu */}
      {menuOpen && (
        <div className="lexi-surface border-t-2 px-4 py-4 lg:hidden">
          <nav className="flex flex-col gap-2 md:hidden" aria-label="Mobile navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <div key={item.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleNav(item.id)}
                    aria-current={isActive ? "page" : undefined}
                    className={`inline-flex min-h-[50px] flex-1 items-center gap-3 rounded-2xl px-4 py-3 text-left text-[18px] font-medium transition-colors ${
                      isActive
                        ? "bg-[#BFDCC8] text-[#2E3440]"
                        : "bg-[var(--app-bg)] text-[#2E3440] hover:bg-[#DCECE0]"
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                  <SpeakButton text={item.label} lang={language} rate={speechRate} voiceURI={voiceURI} />
                </div>
              );
            })}
          </nav>

          <div className="mt-3 flex flex-wrap items-center gap-2 md:mt-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleAutoSpeak}
                aria-pressed={autoSpeakWelcome}
                className={`inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 px-4 py-2 text-[17px] font-medium ${
                  autoSpeakWelcome
                    ? "border-[#9FC4AA] bg-[#BFDCC8] text-[#2E3440]"
                    : "border-[var(--app-border)] bg-[var(--app-bg)] text-[#2E3440]"
                }`}
              >
                {autoSpeakWelcome ? (
                  <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-5 w-5 shrink-0" aria-hidden="true" />
                )}
                <span>{autoSpeakWelcome ? t.controls.voiceAuto : t.controls.voiceMuted}</span>
              </button>
              <SpeakButton
                text={autoSpeakWelcome ? t.controls.voiceAuto : t.controls.voiceMuted}
                lang={language}
                compact
              />
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onToggleReduceMotion}
                aria-pressed={reduceMotion}
                className={`inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 px-4 py-2 text-[17px] font-medium ${
                  reduceMotion
                    ? "border-[#EBB89D] bg-[#F8D5C2] text-[#2E3440]"
                    : "border-[var(--app-border)] bg-[var(--app-bg)] text-[#2E3440]"
                }`}
              >
                {reduceMotion ? (
                  <PauseCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                ) : (
                  <PlayCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                )}
                <span>{reduceMotion ? t.controls.motionOff : t.controls.motionOn}</span>
              </button>
              <SpeakButton
                text={reduceMotion ? t.controls.motionOff : t.controls.motionOn}
                lang={language}
                compact
              />
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
