import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  FileText,
  Image as ImageIcon,
  Loader2,
  Pencil,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import { AppStrings } from "../i18n";
import { TINT_TOKENS } from "../lib/fonts";
import {
  DisplaySettings,
  Language,
  SyllableMap,
  WordMeaningState,
  WordToken,
} from "../types";
import {
  getVoicesForLanguage,
  isSpeechSupported,
  speakSingleText,
  stopSpeech,
} from "../lib/speech";
import { naturalVoice } from "../lib/naturalVoice";
import {
  recordReadingSeconds,
  recordWordTapped,
} from "../lib/storage";
import {
  cleanWordKey,
  detectTextLanguage,
  splitSentences,
  tokenizeText,
} from "../lib/textUtils";
import { ErrorBanner } from "./ErrorBanner";
import { ReaderControls } from "./ReaderControls";
import { SpeakButton } from "./SpeakButton";

type ReaderStage = "input" | "review" | "reading";
type InputTab = "paste" | "file" | "photo";

interface ReaderPageProps {
  language: Language;
  settings: DisplaySettings;
  onUpdateSettings: (patch: Partial<DisplaySettings>) => void;
  onResetSettings: () => void;
  savedText: string;
  onSaveText: (text: string) => void;
  t: AppStrings;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read this file."));
    reader.readAsDataURL(file);
  });
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Could not read this text file."));
    reader.readAsText(file);
  });
}

export function ReaderPage({
  language,
  settings,
  onUpdateSettings,
  onResetSettings,
  savedText,
  onSaveText,
  t,
}: ReaderPageProps) {
  const [stage, setStage] = useState<ReaderStage>(savedText.trim() ? "reading" : "input");
  const [inputTab, setInputTab] = useState<InputTab>("paste");
  const [draftText, setDraftText] = useState<string>(savedText);
  const [activeText, setActiveText] = useState<string>(savedText);
  const [controlsOpen, setControlsOpen] = useState<boolean>(false);

  // Extraction state (Photo / PDF)
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [pendingUpload, setPendingUpload] = useState<{
    dataBase64: string;
    mimeType: string;
    previewUrl: string | null;
    fileName: string;
  } | null>(null);
  const [reviewText, setReviewText] = useState("");
  const [reviewPreviewUrl, setReviewPreviewUrl] = useState<string | null>(null);

  // Voices state
  const [allVoices, setAllVoices] = useState<SpeechSynthesisVoice[]>([]);
  const speechSupported = isSpeechSupported();

  // Read-aloud state
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [hasPlayedOnce, setHasPlayedOnce] = useState(false);
  const [usingFallbackVoice, setUsingFallbackVoice] = useState(false);
  const [activeWordIndex, setActiveWordIndex] = useState<number>(-1);
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number>(-1);
  const [activeSyllableKey, setActiveSyllableKey] = useState<string | null>(null);
  const speakingSessionStartRef = useRef<number | null>(null);

  // Syllables state
  const [syllableMap, setSyllableMap] = useState<SyllableMap>({});
  const [syllablesLoading, setSyllablesLoading] = useState(false);
  const [syllableError, setSyllableError] = useState<string | null>(null);
  const fetchedSyllableKeysRef = useRef<Set<string>>(new Set());

  // Word meaning state
  const [wordHelper, setWordHelper] = useState<WordMeaningState | null>(null);
  const meaningCacheRef = useRef<Map<string, string>>(new Map());

  // Line focus ruler state
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const wordRefs = useRef<Map<number, HTMLElement>>(new Map());
  const [rulerBand, setRulerBand] = useState<{ top: number; height: number } | null>(null);

  // File input refs
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Optional auto-read welcome line when opening Reader
  useEffect(() => {
    if (settings.autoSpeakWelcome) {
      speakSingleText(`${t.reader.pageTitle}. ${t.reader.pageSubtitle}`, {
        lang: language,
        rate: settings.speechRate,
        voiceURI: settings.voiceURI,
      });
    }
    // Only on initial mount of Reader page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tokenized = useMemo(() => tokenizeText(activeText), [activeText]);
  const sentenceRanges = useMemo(() => {
    const list = splitSentences(tokenized.fullText);
    const ranges: Array<{ start: number; end: number }> = [];
    let cursor = 0;
    for (const s of list) {
      const idx = tokenized.fullText.indexOf(s, cursor);
      if (idx >= 0) {
        ranges.push({ start: idx, end: idx + s.length });
        cursor = idx + s.length;
      } else {
        ranges.push({ start: cursor, end: cursor + s.length });
      }
    }
    return ranges;
  }, [tokenized.fullText]);

  const textLanguage: Language = useMemo(
    () => (activeText.trim() ? detectTextLanguage(activeText) : language),
    [activeText, language]
  );

  const matchingVoices = useMemo(
    () => getVoicesForLanguage(allVoices, textLanguage),
    [allVoices, textLanguage]
  );

  useEffect(() => {
    if (!speechSupported) return;
    const syncVoices = () => setAllVoices(window.speechSynthesis.getVoices());
    syncVoices();
    window.speechSynthesis.addEventListener("voiceschanged", syncVoices);
    return () => window.speechSynthesis.removeEventListener("voiceschanged", syncVoices);
  }, [speechSupported]);

  useEffect(() => {
    naturalVoice.setRate(settings.speechRate);
  }, [settings.speechRate]);

  const handleStopReading = useCallback(() => {
    naturalVoice.stop();
    stopSpeech();
    if (speakingSessionStartRef.current !== null) {
      const elapsedSec = (Date.now() - speakingSessionStartRef.current) / 1000;
      recordReadingSeconds(elapsedSec, tokenized.words.length);
      speakingSessionStartRef.current = null;
    }
    setIsSpeaking(false);
    setIsPaused(false);
    setActiveWordIndex(-1);
    setActiveSentenceIdx(-1);
    setActiveSyllableKey(null);
  }, [tokenized.words.length]);

  useEffect(() => {
    return () => {
      naturalVoice.stop();
      stopSpeech();
    };
  }, []);

  useEffect(() => {
    if (activeText) {
      onSaveText(activeText);
    }
    setHasPlayedOnce(false);
    setActiveWordIndex(-1);
    setActiveSentenceIdx(-1);
  }, [activeText, onSaveText]);

  const updateRulerToElement = useCallback(
    (el: HTMLElement | null) => {
      if (!el || !sheetRef.current) return;
      const sheetRect = sheetRef.current.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const paddingY = Math.max(4, Math.round(settings.fontSize * 0.16));
      setRulerBand({
        top: Math.max(0, elRect.top - sheetRect.top - paddingY),
        height: elRect.height + paddingY * 2,
      });
    },
    [settings.fontSize]
  );

  useEffect(() => {
    if (!settings.lineFocus || activeWordIndex < 0) return;
    const el = wordRefs.current.get(activeWordIndex) ?? null;
    updateRulerToElement(el);
  }, [activeWordIndex, settings.lineFocus, updateRulerToElement]);

  const handleSheetMouseMove = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>) => {
      if (!settings.lineFocus || isSpeaking || !sheetRef.current) return;
      const sheetRect = sheetRef.current.getBoundingClientRect();
      const pointerY = e.clientY;
      let bestEl: HTMLElement | null = null;
      let bestDist = Number.POSITIVE_INFINITY;

      for (const el of wordRefs.current.values()) {
        const rect = el.getBoundingClientRect();
        const centerY = rect.top + rect.height / 2;
        const dist = Math.abs(pointerY - centerY);
        if (dist < bestDist) {
          bestDist = dist;
          bestEl = el;
        }
        if (dist < rect.height * 0.45) break;
      }

      if (bestEl) {
        updateRulerToElement(bestEl);
      } else {
        const fallbackHeight = settings.fontSize * settings.lineHeight;
        setRulerBand({
          top: Math.max(0, pointerY - sheetRect.top - fallbackHeight / 2),
          height: fallbackHeight,
        });
      }
    },
    [settings.lineFocus, settings.fontSize, settings.lineHeight, isSpeaking, updateRulerToElement]
  );

  useEffect(() => {
    if (!settings.lineFocus) {
      setRulerBand(null);
    } else if (sheetRef.current && !rulerBand) {
      const firstWord = wordRefs.current.get(0) ?? null;
      if (firstWord) updateRulerToElement(firstWord);
    }
  }, [settings.lineFocus, rulerBand, updateRulerToElement]);

  const fetchSyllablesForActiveText = useCallback(async () => {
    if (tokenized.words.length === 0) return;
    const lang = textLanguage;
    const needed = Array.from(
      new Set(
        tokenized.words
          .map((w) => w.text)
          .filter((word) => !fetchedSyllableKeysRef.current.has(`${lang}:${cleanWordKey(word)}`))
      )
    );

    if (needed.length === 0) return;

    setSyllablesLoading(true);
    setSyllableError(null);

    try {
      for (let i = 0; i < needed.length; i += 50) {
        const chunk = needed.slice(i, i + 50);
        const res = await fetch("/api/syllables", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ words: chunk, language: lang }),
        });

        const data = (await res.json()) as {
          syllables?: SyllableMap;
          error?: string;
        };

        if (!res.ok) {
          throw new Error(data.error || "Could not split words right now.");
        }

        const returned = data.syllables ?? {};
        setSyllableMap((prev) => ({ ...prev, ...returned }));
        for (const w of chunk) {
          fetchedSyllableKeysRef.current.add(`${lang}:${cleanWordKey(w)}`);
        }
      }
    } catch (err) {
      setSyllableError(
        err instanceof Error
          ? err.message
          : "Could not split words right now. Please retry."
      );
    } finally {
      setSyllablesLoading(false);
    }
  }, [tokenized.words, textLanguage]);

  useEffect(() => {
    if (stage === "reading" && settings.syllableMode && activeText.trim()) {
      void fetchSyllablesForActiveText();
    }
  }, [stage, settings.syllableMode, activeText, fetchSyllablesForActiveText]);

  const handleStartReadingAloud = useCallback(() => {
    if (!tokenized.fullText.trim()) return;
    if (!settings.naturalVoiceEnabled && !speechSupported) return;
    handleStopReading();

    speakingSessionStartRef.current = Date.now();
    setHasPlayedOnce(true);
    setIsSpeaking(true);
    setIsPaused(false);
    setActiveSentenceIdx(0);

    void naturalVoice.play({
      text: tokenized.fullText,
      lang: textLanguage,
      voiceFeel: settings.voiceFeel,
      rate: settings.speechRate,
      naturalVoiceEnabled: settings.naturalVoiceEnabled,
      voiceURI: settings.voiceURI,
      allVoices,
      callbacks: {
        onSentenceStart: (idx) => {
          setActiveSentenceIdx(idx);
          const range = sentenceRanges[idx];
          if (range) {
            const firstWord = tokenized.words.find(
              (w) => w.charStart >= range.start && w.charStart < range.end
            );
            if (firstWord) {
              setActiveWordIndex(firstWord.wordIndex);
            }
          }
        },
        onStateChange: (st) => {
          if (st === "paused") {
            setIsPaused(true);
          } else if (st === "playing" || st === "loading") {
            setIsSpeaking(true);
            setIsPaused(false);
          } else if (st === "idle") {
            setIsSpeaking(false);
            setIsPaused(false);
            setActiveWordIndex(-1);
            setActiveSentenceIdx(-1);
          }
        },
        onFallbackChange: (fallback) => {
          setUsingFallbackVoice(fallback);
        },
        onEnd: () => {
          if (speakingSessionStartRef.current !== null) {
            const elapsedSec = (Date.now() - speakingSessionStartRef.current) / 1000;
            recordReadingSeconds(elapsedSec, tokenized.words.length);
            speakingSessionStartRef.current = null;
          }
          setIsSpeaking(false);
          setIsPaused(false);
          setActiveWordIndex(-1);
          setActiveSentenceIdx(-1);
        },
      },
    });
  }, [
    tokenized,
    sentenceRanges,
    speechSupported,
    allVoices,
    textLanguage,
    settings.voiceFeel,
    settings.voiceURI,
    settings.speechRate,
    settings.naturalVoiceEnabled,
    handleStopReading,
  ]);

  const handlePauseReading = useCallback(() => {
    naturalVoice.pause();
    setIsPaused(true);
  }, []);

  const handleResumeReading = useCallback(() => {
    naturalVoice.resume();
    setIsPaused(false);
  }, []);

  const fetchWordMeaning = useCallback(
    async (word: string, wordIndex: number, sentence: string) => {
      const lang = detectTextLanguage(word) === "hi" ? "hi" : textLanguage;
      const cacheKey = `${lang}:${cleanWordKey(word)}`;
      const cached = meaningCacheRef.current.get(cacheKey);
      if (cached) {
        setWordHelper({ word, wordIndex, sentence, status: "ready", meaning: cached });
        return;
      }

      setWordHelper({ word, wordIndex, sentence, status: "loading", meaning: "" });

      try {
        const res = await fetch("/api/meaning", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ word, contextSentence: sentence, language: lang }),
        });
        const data = (await res.json()) as { simpleMeaning?: string; error?: string };
        if (!res.ok) throw new Error(data.error || "Could not look up that word.");
        const meaning = (data.simpleMeaning ?? "").trim();
        meaningCacheRef.current.set(cacheKey, meaning);
        setWordHelper({ word, wordIndex, sentence, status: "ready", meaning });
      } catch (err) {
        setWordHelper({
          word,
          wordIndex,
          sentence,
          status: "error",
          meaning: "",
          error:
            err instanceof Error
              ? err.message
              : "Could not find a meaning right now.",
        });
      }
    },
    [textLanguage]
  );

  const handleTapWord = useCallback(
    (token: WordToken) => {
      handleStopReading();
      setActiveWordIndex(token.wordIndex);
      recordWordTapped(token.text);
      void naturalVoice.play({
        text: token.text,
        lang: detectTextLanguage(token.text),
        voiceFeel: settings.voiceFeel,
        rate: Math.max(0.7, settings.speechRate - 0.05),
        naturalVoiceEnabled: settings.naturalVoiceEnabled,
        voiceURI: settings.voiceURI,
        allVoices,
        isShortWord: true,
        callbacks: {
          onFallbackChange: (fallback) => setUsingFallbackVoice(fallback),
        },
      });
      void fetchWordMeaning(token.text, token.wordIndex, token.sentence);
    },
    [
      handleStopReading,
      settings.voiceFeel,
      settings.speechRate,
      settings.naturalVoiceEnabled,
      settings.voiceURI,
      allVoices,
      fetchWordMeaning,
    ]
  );

  const handleTapSyllable = useCallback(
    (token: WordToken, part: string, partIndex: number) => {
      handleStopReading();
      const key = `${token.wordIndex}-${partIndex}`;
      setActiveSyllableKey(key);
      setActiveWordIndex(token.wordIndex);
      void naturalVoice.play({
        text: part,
        lang: detectTextLanguage(token.text),
        voiceFeel: settings.voiceFeel,
        rate: Math.max(0.65, settings.speechRate - 0.1),
        naturalVoiceEnabled: settings.naturalVoiceEnabled,
        voiceURI: settings.voiceURI,
        allVoices,
        isShortWord: true,
        callbacks: {
          onFallbackChange: (fallback) => setUsingFallbackVoice(fallback),
          onEnd: () => setActiveSyllableKey((prev) => (prev === key ? null : prev)),
        },
      });
      void fetchWordMeaning(token.text, token.wordIndex, token.sentence);
    },
    [
      handleStopReading,
      settings.voiceFeel,
      settings.speechRate,
      settings.naturalVoiceEnabled,
      settings.voiceURI,
      allVoices,
      fetchWordMeaning,
    ]
  );

  const runExtraction = useCallback(
    async (payload: {
      dataBase64: string;
      mimeType: string;
      previewUrl: string | null;
      fileName: string;
    }) => {
      setExtracting(true);
      setExtractError(null);
      setPendingUpload(payload);

      try {
        const res = await fetch("/api/extract", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dataBase64: payload.dataBase64,
            mimeType: payload.mimeType,
            languageHint: language,
          }),
        });

        const data = (await res.json()) as { text?: string; error?: string };
        if (!res.ok) throw new Error(data.error || "Could not read this page.");

        const extracted = (data.text ?? "").trim();
        if (!extracted) {
          setExtractError(
            language === "hi"
              ? "इस फोटो में साफ़ टेक्स्ट नहीं दिखा। दोबारा कोशिश करें।"
              : "No readable text found. Try a clearer photo."
          );
          return;
        }

        setReviewText(extracted);
        setReviewPreviewUrl(payload.previewUrl);
        setStage("review");
      } catch (err) {
        setExtractError(
          err instanceof Error ? err.message : "Could not read this page. Retry."
        );
      } finally {
        setExtracting(false);
      }
    },
    [language]
  );

  const handleDocumentUpload = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;

      setExtractError(null);
      const lowerName = file.name.toLowerCase();

      if (file.type.startsWith("text/") || lowerName.endsWith(".txt") || lowerName.endsWith(".md")) {
        try {
          const text = (await readFileAsText(file)).trim();
          if (!text) {
            setExtractError(
              language === "hi" ? "यह फ़ाइल खाली है।" : "That file is empty."
            );
            return;
          }
          setDraftText(text);
          setActiveText(text);
          setWordHelper(null);
          setStage("reading");
        } catch {
          setExtractError(
            language === "hi" ? "फ़ाइल खुल नहीं सकी।" : "Could not open file."
          );
        }
        return;
      }

      if (file.type === "application/pdf" || lowerName.endsWith(".pdf")) {
        const dataUrl = await readFileAsDataUrl(file);
        await runExtraction({
          dataBase64: dataUrl,
          mimeType: "application/pdf",
          previewUrl: null,
          fileName: file.name,
        });
        return;
      }

      setExtractError(
        language === "hi"
          ? "PDF या टेक्स्ट फ़ाइल चुनें।"
          : "Pick a PDF or text file."
      );
    },
    [language, runExtraction]
  );

  const handlePhotoUpload = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;

      setExtractError(null);
      const mimeType = file.type || "image/jpeg";
      if (!mimeType.startsWith("image/")) {
        setExtractError(
          language === "hi" ? "कृपया एक फोटो चुनें।" : "Please pick an image."
        );
        return;
      }

      try {
        const dataUrl = await readFileAsDataUrl(file);
        await runExtraction({
          dataBase64: dataUrl,
          mimeType,
          previewUrl: dataUrl,
          fileName: file.name,
        });
      } catch {
        setExtractError(
          language === "hi" ? "फोटो खुल नहीं सकी।" : "Could not open photo."
        );
      }
    },
    [language, runExtraction]
  );

  const handleOpenPasteInReader = () => {
    const trimmed = draftText.trim();
    if (!trimmed) return;
    handleStopReading();
    setActiveText(trimmed);
    setWordHelper(null);
    setStage("reading");
  };

  const handleConfirmReview = () => {
    const trimmed = reviewText.trim();
    if (!trimmed) return;
    handleStopReading();
    setDraftText(trimmed);
    setActiveText(trimmed);
    setWordHelper(null);
    setReviewPreviewUrl(null);
    setPendingUpload(null);
    setStage("reading");
  };

  const sheetTheme = TINT_TOKENS[settings.bgTint];

  const getSyllableParts = (word: string): string[] | null => {
    if (!settings.syllableMode) return null;
    return syllableMap[word] ?? syllableMap[cleanWordKey(word)] ?? null;
  };

  return (
    <main className="animate-page-enter mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
      {/* Minimal Top heading row */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="text-left">
          <div className="flex items-center gap-3">
            <h1 className="m-0 text-[30px] font-semibold leading-[1.3] text-[#2E3440]">
              {t.reader.pageTitle}
            </h1>
            <SpeakButton
              text={`${t.reader.pageTitle}. ${t.reader.pageSubtitle}`}
              lang={language}
              rate={settings.speechRate}
              voiceURI={settings.voiceURI}
            />
          </div>
          <p className="lexi-body-text m-0 mt-1 max-w-[60ch] text-[#4C566A]">
            {t.reader.pageSubtitle}
          </p>
        </div>

        {stage === "reading" && (
          <div className="flex flex-wrap gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  handleStopReading();
                  setDraftText(activeText);
                  setInputTab("paste");
                  setStage("input");
                }}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2 text-[17px] font-medium text-[#2E3440] hover:bg-[#DCECE0]"
              >
                <Pencil className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                <span>{t.reader.editText}</span>
              </button>
              <SpeakButton text={t.reader.editText} lang={language} compact />
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  handleStopReading();
                  setWordHelper(null);
                  setStage("input");
                }}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[#9FC4AA] bg-[#BFDCC8] px-4 py-2 text-[17px] font-medium text-[#2E3440] hover:bg-[#9FC4AA]"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                <span>{t.reader.backToInput}</span>
              </button>
              <SpeakButton text={t.reader.backToInput} lang={language} compact />
            </div>
          </div>
        )}
      </div>

      {/* STAGE 1: INPUT */}
      {stage === "input" && (
        <section className="space-y-6">
          <div
            className="lexi-surface flex flex-wrap gap-2 rounded-3xl border-2 p-2"
            role="tablist"
            aria-label={t.reader.pageTitle}
          >
            {(
              [
                { id: "paste" as InputTab, label: t.reader.inputTabs.paste, icon: Pencil },
                { id: "file" as InputTab, label: t.reader.inputTabs.file, icon: FileText },
                { id: "photo" as InputTab, label: t.reader.inputTabs.photo, icon: Camera },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = inputTab === tab.id;
              return (
                <div key={tab.id} className="flex flex-1 items-center gap-1 min-w-[140px]">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setInputTab(tab.id);
                      setExtractError(null);
                    }}
                    className={`inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-4 py-3 text-[18px] font-medium transition-colors ${
                      active
                        ? "bg-[#BFDCC8] text-[#2E3440]"
                        : "text-[#2E3440] hover:bg-[var(--app-bg)]"
                    }`}
                  >
                    <Icon className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                  <SpeakButton text={tab.label} lang={language} compact />
                </div>
              );
            })}
          </div>

          {extractError && (
            <ErrorBanner
              message={extractError}
              retryLabel={t.reader.retry}
              language={language}
              onRetry={
                pendingUpload ? () => void runExtraction(pendingUpload) : undefined
              }
              onDismiss={() => setExtractError(null)}
            />
          )}

          {inputTab === "paste" && (
            <div className="lexi-surface rounded-3xl border-2 p-5 sm:p-7">
              <div className="mb-3 flex items-center gap-2">
                <label
                  htmlFor="lexi-paste-area"
                  className="text-[19px] font-semibold text-[#2E3440]"
                >
                  {t.reader.pasteLabel}
                </label>
                <SpeakButton text={t.reader.pasteLabel} lang={language} compact />
              </div>

              <textarea
                id="lexi-paste-area"
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                rows={7}
                placeholder={t.reader.pastePlaceholder}
                className="lexi-body-text w-full rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-bg)] p-5 text-[#2E3440] placeholder:text-[#4C566A]/70"
              />

              <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[17px] text-[#4C566A]">
                    {t.reader.trySampleLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDraftText(t.samples.short)}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-bg)] px-4 py-2 text-[16px] font-medium text-[#2E3440] hover:bg-[#DCECE0]"
                  >
                    <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.reader.sampleShortTitle}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraftText(t.samples.story)}
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-bg)] px-4 py-2 text-[16px] font-medium text-[#2E3440] hover:bg-[#DCECE0]"
                  >
                    <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t.reader.sampleStoryTitle}</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleOpenPasteInReader}
                    disabled={!draftText.trim()}
                    className="inline-flex min-h-[54px] items-center gap-2.5 rounded-2xl border-2 border-[#9FC4AA] bg-[#BFDCC8] px-7 py-3 text-[19px] font-semibold text-[#2E3440] transition-colors hover:bg-[#9FC4AA] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <BookOpen className="h-5 w-5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                    <span>{t.reader.startReadingBtn}</span>
                  </button>
                  <SpeakButton text={t.reader.startReadingBtn} lang={language} compact />
                </div>
              </div>
            </div>
          )}

          {inputTab === "file" && (
            <div className="lexi-surface rounded-3xl border-2 p-7 text-left sm:p-10">
              <input
                ref={docInputRef}
                type="file"
                accept=".txt,.md,.pdf,text/plain,text/markdown,application/pdf"
                onChange={handleDocumentUpload}
                className="sr-only"
                aria-label={t.reader.chooseFileBtn}
              />

              <div className="flex items-center gap-3">
                <h2 className="m-0 text-[22px] font-semibold text-[#2E3440]">
                  {t.reader.uploadFileTitle}
                </h2>
                <SpeakButton
                  text={`${t.reader.uploadFileTitle}. ${t.reader.uploadFileHint}`}
                  lang={language}
                  compact
                />
              </div>
              <p className="lexi-body-text mt-2 max-w-[58ch] text-[#4C566A]">
                {t.reader.uploadFileHint}
              </p>

              <div className="mt-6">
                {extracting ? (
                  <div className="inline-flex min-h-[54px] items-center gap-3 rounded-2xl bg-[var(--app-bg)] px-6 py-3 text-[18px] font-medium text-[#2E3440]">
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    <span>{t.reader.extractingLabel}</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => docInputRef.current?.click()}
                      className="inline-flex min-h-[56px] items-center gap-3 rounded-2xl border-2 border-[#9FC4AA] bg-[#BFDCC8] px-7 py-3.5 text-[19px] font-semibold text-[#2E3440] transition-colors hover:bg-[#9FC4AA]"
                    >
                      <Upload className="h-5 w-5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                      <span>{t.reader.chooseFileBtn}</span>
                    </button>
                    <SpeakButton text={t.reader.chooseFileBtn} lang={language} compact />
                  </div>
                )}
              </div>
            </div>
          )}

          {inputTab === "photo" && (
            <div className="lexi-surface rounded-3xl border-2 p-7 text-left sm:p-10">
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handlePhotoUpload}
                className="sr-only"
                aria-label={t.reader.takePhotoBtn}
              />
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="sr-only"
                aria-label={t.reader.uploadPhotoBtn}
              />

              <div className="flex items-center gap-3">
                <h2 className="m-0 text-[22px] font-semibold text-[#2E3440]">
                  {t.reader.inputTabs.photo}
                </h2>
                <SpeakButton
                  text={`${t.reader.inputTabs.photo}. ${t.reader.photoHint}`}
                  lang={language}
                  compact
                />
              </div>
              <p className="lexi-body-text mt-2 max-w-[58ch] text-[#4C566A]">
                {t.reader.photoHint}
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                {extracting ? (
                  <div className="inline-flex min-h-[54px] items-center gap-3 rounded-2xl bg-[var(--app-bg)] px-6 py-3 text-[18px] font-medium text-[#2E3440]">
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    <span>{t.reader.extractingLabel}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="inline-flex min-h-[56px] items-center gap-3 rounded-2xl border-2 border-[#9FC4AA] bg-[#BFDCC8] px-7 py-3.5 text-[19px] font-semibold text-[#2E3440] transition-colors hover:bg-[#9FC4AA]"
                      >
                        <Camera className="h-5 w-5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                        <span>{t.reader.takePhotoBtn}</span>
                      </button>
                      <SpeakButton text={t.reader.takePhotoBtn} lang={language} compact />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => photoInputRef.current?.click()}
                        className="inline-flex min-h-[56px] items-center gap-3 rounded-2xl border-2 border-[#EBB89D] bg-[#F8D5C2] px-7 py-3.5 text-[19px] font-semibold text-[#2E3440] transition-colors hover:bg-[#EBB89D]"
                      >
                        <ImageIcon className="h-5 w-5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                        <span>{t.reader.uploadPhotoBtn}</span>
                      </button>
                      <SpeakButton text={t.reader.uploadPhotoBtn} lang={language} compact />
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* STAGE 2: REVIEW EXTRACTED TEXT */}
      {stage === "review" && (
        <section className="lexi-surface space-y-5 rounded-3xl border-2 p-5 sm:p-7">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="m-0 text-[24px] font-semibold text-[#2E3440]">
                {t.reader.reviewTitle}
              </h2>
              <SpeakButton
                text={`${t.reader.reviewTitle}. ${t.reader.reviewHint}`}
                lang={language}
                compact
              />
            </div>
            <p className="lexi-body-text mt-1 max-w-[60ch] text-[#4C566A]">
              {t.reader.reviewHint}
            </p>
          </div>

          <div
            className={`grid grid-cols-1 gap-5 ${
              reviewPreviewUrl ? "lg:grid-cols-12" : ""
            }`}
          >
            {reviewPreviewUrl && (
              <div className="lg:col-span-5">
                <img
                  src={reviewPreviewUrl}
                  alt="Scanned page preview"
                  className="max-h-[420px] w-full rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-bg)] object-contain"
                />
              </div>
            )}

            <div className={reviewPreviewUrl ? "lg:col-span-7" : ""}>
              <textarea
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                rows={10}
                aria-label={t.reader.reviewTitle}
                className="lexi-body-text w-full rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-bg)] p-5 text-[#2E3440]"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleConfirmReview}
                disabled={!reviewText.trim()}
                className="inline-flex min-h-[54px] items-center gap-2.5 rounded-2xl border-2 border-[#9FC4AA] bg-[#BFDCC8] px-7 py-3 text-[19px] font-semibold text-[#2E3440] transition-colors hover:bg-[#9FC4AA] disabled:opacity-50"
              >
                <Check className="h-5 w-5 shrink-0" strokeWidth={2.4} aria-hidden="true" />
                <span>{t.reader.reviewConfirmBtn}</span>
              </button>
              <SpeakButton text={t.reader.reviewConfirmBtn} lang={language} compact />
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setReviewPreviewUrl(null);
                  setPendingUpload(null);
                  setStage("input");
                }}
                className="inline-flex min-h-[54px] items-center gap-2.5 rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-bg)] px-6 py-3 text-[18px] font-medium text-[#2E3440] transition-colors hover:bg-[#E9DDBE]"
              >
                <ArrowLeft className="h-5 w-5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                <span>{t.reader.reviewDiscardBtn}</span>
              </button>
              <SpeakButton text={t.reader.reviewDiscardBtn} lang={language} compact />
            </div>
          </div>
        </section>
      )}

      {/* STAGE 3: ACTIVE READING WORKSPACE */}
      {stage === "reading" && (
        <section className="space-y-5">
          <ReaderControls
            settings={settings}
            onUpdateSettings={onUpdateSettings}
            onResetSettings={onResetSettings}
            panelOpen={controlsOpen}
            onTogglePanel={() => setControlsOpen((p) => !p)}
            speechSupported={speechSupported}
            isSpeaking={isSpeaking}
            isPaused={isPaused}
            onPlay={handleStartReadingAloud}
            onPause={handlePauseReading}
            onResume={handleResumeReading}
            onStop={handleStopReading}
            onReplay={handleStartReadingAloud}
            hasPlayedOnce={hasPlayedOnce}
            usingFallbackVoice={usingFallbackVoice}
            matchingVoices={matchingVoices}
            uiLanguage={language}
            textLanguage={textLanguage}
            syllablesLoading={syllablesLoading}
            t={t}
          />

          {syllableError && (
            <ErrorBanner
              message={syllableError}
              retryLabel={t.reader.retry}
              language={language}
              onRetry={() => void fetchSyllablesForActiveText()}
              onDismiss={() => setSyllableError(null)}
            />
          )}

          {/* Word Helper card */}
          <div
            aria-live="polite"
            className={`rounded-3xl border-2 p-5 text-left transition-colors ${
              wordHelper
                ? "border-[#EBB89D] bg-[#F8D5C2]"
                : "border-[var(--app-border)] bg-[var(--app-surface)]"
            }`}
          >
            {!wordHelper ? (
              <div className="flex items-center justify-between gap-3">
                <p className="lexi-body-text m-0 text-[#4C566A]">
                  {settings.syllableMode
                    ? t.reader.wordCard.syllableTapHint
                    : t.reader.wordCard.tapHint}
                </p>
                <SpeakButton
                  text={
                    settings.syllableMode
                      ? t.reader.wordCard.syllableTapHint
                      : t.reader.wordCard.tapHint
                  }
                  lang={language}
                  compact
                />
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-[22px] font-semibold text-[#2E3440]">
                      {getSyllableParts(wordHelper.word)?.join(" · ") ?? wordHelper.word}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        void naturalVoice.play({
                          text: wordHelper.word,
                          lang: detectTextLanguage(wordHelper.word),
                          voiceFeel: settings.voiceFeel,
                          rate: Math.max(0.7, settings.speechRate - 0.05),
                          naturalVoiceEnabled: settings.naturalVoiceEnabled,
                          voiceURI: settings.voiceURI,
                          allVoices,
                          isShortWord: true,
                        })
                      }
                      className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-[#FAF3E3] px-4 py-2 text-[16px] font-medium text-[#2E3440] transition-colors hover:bg-[#BFDCC8]"
                    >
                      <Volume2 className="h-5 w-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                      <span>{t.reader.wordCard.hearWord}</span>
                    </button>
                  </div>

                  {wordHelper.status === "loading" && (
                    <p className="flex items-center gap-2 text-[#2E3440]">
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>{t.reader.wordCard.loading}</span>
                    </p>
                  )}

                  {wordHelper.status === "ready" && (
                    <div className="flex items-center gap-2">
                      <p className="lexi-body-text m-0 max-w-[62ch] text-[#2E3440]">
                        {wordHelper.meaning}
                      </p>
                      <SpeakButton
                        text={wordHelper.meaning}
                        lang={detectTextLanguage(wordHelper.meaning)}
                        compact
                      />
                    </div>
                  )}

                  {wordHelper.status === "error" && (
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="lexi-body-text m-0 text-[#2E3440]">{wordHelper.error}</p>
                      <button
                        type="button"
                        onClick={() =>
                          void fetchWordMeaning(
                            wordHelper.word,
                            wordHelper.wordIndex,
                            wordHelper.sentence
                          )
                        }
                        className="inline-flex min-h-[48px] items-center rounded-2xl bg-[#FAF3E3] px-4 py-2 text-[16px] font-medium text-[#2E3440] hover:bg-[#BFDCC8]"
                      >
                        {t.reader.retry}
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setWordHelper(null)}
                  aria-label={t.reader.wordCard.close}
                  className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 self-start rounded-2xl bg-[#FAF3E3] px-4 py-2 text-[16px] font-medium text-[#2E3440] hover:bg-[#DCECE0] sm:self-center"
                >
                  <X className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.reader.wordCard.close}</span>
                </button>
              </div>
            )}
          </div>

          {settings.lineFocus && (
            <div className="flex items-center gap-2">
              <p className="m-0 text-[16px] text-[#4C566A]">{t.reader.rulerHint}</p>
              <SpeakButton text={t.reader.rulerHint} lang={language} compact />
            </div>
          )}

          {/* Reading Sheet */}
          <article
            ref={sheetRef}
            onMouseMove={handleSheetMouseMove}
            aria-label={t.reader.readingAreaLabel}
            style={{
              backgroundColor: sheetTheme.bg,
              borderColor: sheetTheme.border,
            }}
            className="relative overflow-hidden rounded-3xl border-2 px-6 py-8 text-left transition-colors sm:px-10 sm:py-12"
          >
            {settings.lineFocus && rulerBand && (
              <>
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 z-10 transition-[height] duration-150"
                  style={{
                    height: `${Math.max(0, rulerBand.top)}px`,
                    backgroundColor: sheetTheme.dimOverlay,
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 z-10 border-y-2 border-[#9FC4AA]/80 transition-[top,height] duration-150"
                  style={{
                    top: `${rulerBand.top}px`,
                    height: `${rulerBand.height}px`,
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 z-10 transition-[top] duration-150"
                  style={{
                    top: `${rulerBand.top + rulerBand.height}px`,
                    backgroundColor: sheetTheme.dimOverlay,
                  }}
                />
              </>
            )}

            <div className="lexi-body-text relative z-0 mx-auto max-w-[65ch] space-y-6 text-[#2E3440]">
              {tokenized.paragraphs.map((para) => (
                <p key={para.paragraphIndex} className="m-0 text-left">
                  {para.tokens.map((token) => {
                    if (!token.isWord) {
                      return <span key={token.id}>{token.text}</span>;
                    }

                    const activeRange =
                      activeSentenceIdx >= 0 ? sentenceRanges[activeSentenceIdx] : null;
                    const inActiveSentence = Boolean(
                      activeRange &&
                        token.charStart >= activeRange.start &&
                        token.charStart < activeRange.end
                    );
                    const isSpokenActive =
                      activeWordIndex === token.wordIndex || inActiveSentence;
                    const parts = getSyllableParts(token.text);

                    if (parts && parts.length > 1) {
                      return (
                        <span
                          key={token.id}
                          ref={(el) => {
                            if (el) wordRefs.current.set(token.wordIndex, el);
                            else wordRefs.current.delete(token.wordIndex);
                          }}
                          className={`inline-flex flex-wrap items-baseline rounded-xl px-1 py-0.5 transition-colors ${
                            isSpokenActive ? "animate-word-glow bg-[#BFDCC8]" : ""
                          }`}
                        >
                          {parts.map((part, idx) => {
                            const sylKey = `${token.wordIndex}-${idx}`;
                            const isSylActive = activeSyllableKey === sylKey;
                            return (
                              <span key={sylKey} className="inline-flex items-baseline">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    handleTapSyllable(token, part, idx);
                                    if (settings.lineFocus) {
                                      updateRulerToElement(e.currentTarget);
                                    }
                                  }}
                                  className={`cursor-pointer rounded-lg px-0.5 transition-colors hover:bg-[#DCECE0] ${
                                    isSylActive ? "bg-[#F8D5C2]" : ""
                                  }`}
                                >
                                  {part}
                                </button>
                                {idx < parts.length - 1 && (
                                  <span
                                    aria-hidden="true"
                                    className="px-0.5 text-[#4C566A]/65 select-none"
                                  >
                                    ·
                                  </span>
                                )}
                              </span>
                            );
                          })}
                        </span>
                      );
                    }

                    return (
                      <button
                        key={token.id}
                        type="button"
                        ref={(el) => {
                          if (el) wordRefs.current.set(token.wordIndex, el);
                          else wordRefs.current.delete(token.wordIndex);
                        }}
                        onClick={(e) => {
                          handleTapWord(token);
                          if (settings.lineFocus) {
                            updateRulerToElement(e.currentTarget);
                          }
                        }}
                        className={`inline cursor-pointer rounded-xl px-1 py-0.5 text-left transition-colors hover:bg-[#DCECE0] ${
                          isSpokenActive ? "animate-word-glow bg-[#BFDCC8]" : ""
                        }`}
                      >
                        {token.text}
                      </button>
                    );
                  })}
                </p>
              ))}
            </div>
          </article>
        </section>
      )}
    </main>
  );
}
