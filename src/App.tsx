import { useCallback, useEffect, useState } from "react";
import { STRINGS } from "./i18n";
import { getFontStack, TINT_TOKENS } from "./lib/fonts";
import {
  DEFAULT_DISPLAY_SETTINGS,
  loadDisplaySettings,
  loadDraftText,
  loadLanguage,
  loadReduceMotion,
  loadSetupDone,
  saveDisplaySettings,
  saveDraftText,
  saveLanguage,
  saveReduceMotion,
  saveSetupDone,
} from "./lib/storage";
import { DisplaySettings, Language, PageId } from "./types";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import { HomePage } from "./components/HomePage";
import { ReaderPage } from "./components/ReaderPage";
import { ScreenBuddyPage } from "./components/ScreenBuddyPage";
import { PlaceholderPage } from "./components/PlaceholderPage";
import { ComfortSetup } from "./components/ComfortSetup";
import { ComfortPanel } from "./components/ComfortPanel";

export default function App() {
  const [setupDone, setSetupDone] = useState<boolean>(() => loadSetupDone());
  const [page, setPage] = useState<PageId>("home");
  const [language, setLanguage] = useState<Language>(() => loadLanguage());
  const [settings, setSettings] = useState<DisplaySettings>(() =>
    loadDisplaySettings()
  );
  const [reduceMotion, setReduceMotion] = useState<boolean>(() =>
    loadReduceMotion()
  );
  const [savedText, setSavedText] = useState<string>(() => loadDraftText());
  const [comfortOpen, setComfortOpen] = useState<boolean>(false);

  const t = STRINGS[language];

  // Apply chosen font, size, spacing, line height, and tint GLOBALLY across every screen
  useEffect(() => {
    const root = document.documentElement;
    const fontStack = getFontStack(
      language,
      settings.englishFontId,
      settings.hindiFontId
    );
    const tint = TINT_TOKENS[settings.bgTint];

    root.lang = language;
    root.style.setProperty("--app-font", fontStack);
    root.style.setProperty("--app-font-size", `${settings.fontSize}px`);
    root.style.setProperty("--app-letter-spacing", `${settings.letterSpacing}em`);
    root.style.setProperty("--app-word-spacing", `${settings.wordSpacing}em`);
    root.style.setProperty("--app-line-height", String(settings.lineHeight));
    root.style.setProperty("--app-bg", tint.bg);
    root.style.setProperty("--app-surface", tint.surface);
    root.style.setProperty("--app-surface-deep", tint.surfaceDeep);
    root.style.setProperty("--app-border", tint.border);

    saveLanguage(language);
  }, [language, settings]);

  // Sync reduce-motion class on root <html>
  useEffect(() => {
    if (reduceMotion) {
      document.documentElement.classList.add("reduce-motion");
    } else {
      document.documentElement.classList.remove("reduce-motion");
    }
    saveReduceMotion(reduceMotion);
  }, [reduceMotion]);

  // Auto-save display settings
  useEffect(() => {
    saveDisplaySettings(settings);
  }, [settings]);

  const handleUpdateSettings = useCallback((patch: Partial<DisplaySettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetSettings = useCallback(() => {
    setSettings(DEFAULT_DISPLAY_SETTINGS);
  }, []);

  const handleSaveText = useCallback((text: string) => {
    setSavedText(text);
    saveDraftText(text);
  }, []);

  const handleCompleteSetup = useCallback(() => {
    setSetupDone(true);
    saveSetupDone(true);
    setPage("home");
  }, []);

  const handleRetakeSetup = useCallback(() => {
    setSetupDone(false);
    saveSetupDone(false);
  }, []);

  return (
    <div className="lexi-page-bg flex min-h-screen flex-col text-[#2E3440]">
      {!setupDone ? (
        <>
          <ComfortSetup
            language={language}
            settings={settings}
            onSelectLanguage={setLanguage}
            onUpdateSettings={handleUpdateSettings}
            onComplete={handleCompleteSetup}
            t={t}
          />
          <Footer
            text={t.footer}
            language={language}
            speechRate={settings.speechRate}
            voiceURI={settings.voiceURI}
          />
        </>
      ) : (
        <>
          <Header
            activePage={page}
            onNavigate={setPage}
            language={language}
            onToggleLanguage={setLanguage}
            reduceMotion={reduceMotion}
            onToggleReduceMotion={() => setReduceMotion((prev) => !prev)}
            autoSpeakWelcome={settings.autoSpeakWelcome}
            onToggleAutoSpeak={() =>
              handleUpdateSettings({ autoSpeakWelcome: !settings.autoSpeakWelcome })
            }
            speechRate={settings.speechRate}
            voiceURI={settings.voiceURI}
            t={t}
          />

          {page === "home" && (
            <HomePage
              onNavigate={setPage}
              language={language}
              autoSpeakWelcome={settings.autoSpeakWelcome}
              speechRate={settings.speechRate}
              voiceURI={settings.voiceURI}
              t={t}
            />
          )}

          {page === "reader" && (
            <ReaderPage
              language={language}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onResetSettings={handleResetSettings}
              savedText={savedText}
              onSaveText={handleSaveText}
              t={t}
            />
          )}

          {page === "screen" && (
            <ScreenBuddyPage
              language={language}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onNavigate={setPage}
              t={t}
            />
          )}

          {page === "exam" && (
            <PlaceholderPage
              mode="exam"
              onNavigate={setPage}
              language={language}
              autoSpeakWelcome={settings.autoSpeakWelcome}
              speechRate={settings.speechRate}
              voiceURI={settings.voiceURI}
              t={t}
            />
          )}

          {page === "wins" && (
            <PlaceholderPage
              mode="wins"
              onNavigate={setPage}
              language={language}
              autoSpeakWelcome={settings.autoSpeakWelcome}
              speechRate={settings.speechRate}
              voiceURI={settings.voiceURI}
              t={t}
            />
          )}

          <Footer
            text={t.footer}
            language={language}
            speechRate={settings.speechRate}
            voiceURI={settings.voiceURI}
          />
        </>
      )}

      {/* Always-visible floating Comfort button + panel */}
      <ComfortPanel
        open={comfortOpen}
        onOpen={() => setComfortOpen(true)}
        onClose={() => setComfortOpen(false)}
        language={language}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onResetSettings={handleResetSettings}
        onRetakeSetup={handleRetakeSetup}
        reduceMotion={reduceMotion}
        onToggleReduceMotion={() => setReduceMotion((prev) => !prev)}
        t={t}
      />
    </div>
  );
}
