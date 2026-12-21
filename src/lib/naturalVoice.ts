import { Language, VoiceFeel } from "../types";
import { isSpeechSupported, pickBestVoice } from "./speech";
import { detectTextLanguage, splitSentences } from "./textUtils";

interface CachedClip {
  objectUrl: string;
  model: string;
}

const MAX_CACHE_ENTRIES = 60;
const audioClipCache = new Map<string, CachedClip>();

function base64WavToObjectUrl(base64: string, mimeType: string): string {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mimeType || "audio/wav" });
  return URL.createObjectURL(blob);
}

function getCacheKey(text: string, lang: Language, voiceFeel: VoiceFeel): string {
  return `${voiceFeel}:${lang}:${text.trim()}`;
}

export async function fetchNaturalAudioUrl(options: {
  text: string;
  lang: Language;
  voiceFeel: VoiceFeel;
  isShortWord?: boolean;
  signal?: AbortSignal;
}): Promise<{ objectUrl: string; model: string }> {
  const cleanText = options.text.trim();
  const key = getCacheKey(cleanText, options.lang, options.voiceFeel);
  const existing = audioClipCache.get(key);
  if (existing) {
    return existing;
  }

  const res = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: cleanText,
      language: options.lang,
      voiceFeel: options.voiceFeel,
      isShortWord: options.isShortWord,
    }),
    signal: options.signal,
  });

  const data = (await res.json()) as {
    audioBase64?: string;
    mimeType?: string;
    model?: string;
    error?: string;
  };

  if (!res.ok || !data.audioBase64) {
    throw new Error(data.error || "Natural voice unavailable");
  }

  const objectUrl = base64WavToObjectUrl(data.audioBase64, data.mimeType || "audio/wav");
  const entry: CachedClip = {
    objectUrl,
    model: data.model || "gemini-3.8-flash-tts",
  };

  if (audioClipCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = audioClipCache.keys().next().value;
    if (oldestKey) {
      const old = audioClipCache.get(oldestKey);
      if (old) URL.revokeObjectURL(old.objectUrl);
      audioClipCache.delete(oldestKey);
    }
  }
  audioClipCache.set(key, entry);
  return entry;
}

export interface SpeechSessionCallbacks {
  onSentenceStart?: (index: number, sentence: string) => void;
  onStateChange?: (state: "loading" | "playing" | "paused" | "idle") => void;
  onFallbackChange?: (usingBrowserFallback: boolean) => void;
  onEnd?: () => void;
}

export interface SpeechSessionOptions {
  text: string;
  lang?: Language;
  voiceFeel: VoiceFeel;
  rate: number;
  naturalVoiceEnabled: boolean;
  voiceURI?: string;
  allVoices?: SpeechSynthesisVoice[];
  isShortWord?: boolean;
  callbacks?: SpeechSessionCallbacks;
}

/**
 * Manages a single active audio playback session (sentence-by-sentence Gemini TTS
 * with prefetching, caching, speed control, pause/resume/replay, and seamless
 * browser Web Speech API fallback).
 */
class NaturalVoiceManager {
  private audioEl: HTMLAudioElement | null = null;
  private abortCtrl: AbortController | null = null;
  private runToken = 0;
  private currentRate = 0.9;
  private lastOptions: SpeechSessionOptions | null = null;
  private activeCallbacks: SpeechSessionCallbacks | null = null;
  private pausedInFallback = false;
  private fallbackUtteranceActive = false;

  constructor() {
    if (typeof window !== "undefined") {
      window.addEventListener("lexilens-stop-natural-voice", () => {
        this.stopAudioOnly();
      });
    }
  }

  private stopAudioOnly(): void {
    this.runToken += 1;
    if (this.abortCtrl) {
      this.abortCtrl.abort();
      this.abortCtrl = null;
    }
    if (this.audioEl) {
      this.audioEl.onended = null;
      this.audioEl.onerror = null;
      this.audioEl.pause();
      this.audioEl.src = "";
      this.audioEl = null;
    }
    this.pausedInFallback = false;
    this.fallbackUtteranceActive = false;
    if (this.activeCallbacks) {
      const cb = this.activeCallbacks;
      this.activeCallbacks = null;
      cb.onStateChange?.("idle");
    }
  }

  public stop(): void {
    this.stopAudioOnly();
    if (isSpeechSupported()) {
      window.speechSynthesis.cancel();
    }
  }

  public setRate(rate: number): void {
    this.currentRate = Math.min(1.4, Math.max(0.6, rate));
    if (this.audioEl) {
      this.audioEl.playbackRate = this.currentRate;
    }
  }

  public pause(): void {
    if (this.audioEl && !this.audioEl.paused) {
      this.audioEl.pause();
      this.lastOptions?.callbacks?.onStateChange?.("paused");
      return;
    }
    if (this.fallbackUtteranceActive && isSpeechSupported()) {
      window.speechSynthesis.pause();
      this.pausedInFallback = true;
      this.lastOptions?.callbacks?.onStateChange?.("paused");
    }
  }

  public resume(): void {
    if (this.audioEl && this.audioEl.paused) {
      void this.audioEl.play();
      this.lastOptions?.callbacks?.onStateChange?.("playing");
      return;
    }
    if (this.pausedInFallback && isSpeechSupported()) {
      window.speechSynthesis.resume();
      this.pausedInFallback = false;
      this.lastOptions?.callbacks?.onStateChange?.("playing");
    }
  }

  public replay(): void {
    if (this.lastOptions) {
      void this.play(this.lastOptions);
    }
  }

  public async play(options: SpeechSessionOptions): Promise<void> {
    this.stop();
    const myToken = this.runToken;
    this.lastOptions = options;
    this.activeCallbacks = options.callbacks ?? null;
    this.currentRate = Math.min(1.4, Math.max(0.6, options.rate));

    const clean = options.text.trim();
    if (!clean) {
      options.callbacks?.onStateChange?.("idle");
      options.callbacks?.onEnd?.();
      return;
    }

    const sentences = options.isShortWord ? [clean] : splitSentences(clean);
    const detectedLang = options.lang ?? detectTextLanguage(clean);

    if (!options.naturalVoiceEnabled) {
      options.callbacks?.onFallbackChange?.(true);
      await this.playSentencesWithBrowser(sentences, detectedLang, options, myToken, 0);
      return;
    }

    this.abortCtrl = new AbortController();
    const signal = this.abortCtrl.signal;
    options.callbacks?.onStateChange?.("loading");
    options.callbacks?.onFallbackChange?.(false);

    // Track in-flight prefetch promises keyed by sentence index
    const prefetchMap = new Map<number, Promise<{ objectUrl: string; model: string }>>();
    const getOrFetchSentence = (idx: number) => {
      const existing = prefetchMap.get(idx);
      if (existing) return existing;
      const sentenceText = sentences[idx];
      const p = fetchNaturalAudioUrl({
        text: sentenceText,
        lang: detectTextLanguage(sentenceText) || detectedLang,
        voiceFeel: options.voiceFeel,
        isShortWord: options.isShortWord || sentenceText.split(/\s+/).filter(Boolean).length <= 2,
        signal,
      });
      prefetchMap.set(idx, p);
      return p;
    };

    for (let i = 0; i < sentences.length; i += 1) {
      if (myToken !== this.runToken || signal.aborted) return;

      // Prefetch next sentence right away for smooth flow
      if (i + 1 < sentences.length) {
        void getOrFetchSentence(i + 1).catch(() => {
          // Ignore prefetch error; handled when that sentence's turn arrives
        });
      }

      let clip: { objectUrl: string; model: string };
      try {
        clip = await getOrFetchSentence(i);
      } catch (err) {
        if (myToken !== this.runToken || signal.aborted) return;
        // Fallback smoothly to browser speech from sentence i onward
        console.warn("Natural voice unavailable, falling back to browser voice:", err);
        options.callbacks?.onFallbackChange?.(true);
        await this.playSentencesWithBrowser(sentences, detectedLang, options, myToken, i);
        return;
      }

      if (myToken !== this.runToken || signal.aborted) return;

      options.callbacks?.onSentenceStart?.(i, sentences[i]);
      options.callbacks?.onStateChange?.("playing");

      const completed = await this.playAudioUrl(clip.objectUrl, myToken);
      if (myToken !== this.runToken) return;
      if (!completed) {
        options.callbacks?.onFallbackChange?.(true);
        await this.playSentencesWithBrowser(sentences, detectedLang, options, myToken, i);
        return;
      }
    }

    if (myToken === this.runToken) {
      this.activeCallbacks = null;
      options.callbacks?.onStateChange?.("idle");
      options.callbacks?.onEnd?.();
    }
  }

  private playAudioUrl(url: string, myToken: number): Promise<boolean> {
    return new Promise((resolve) => {
      if (myToken !== this.runToken) {
        resolve(false);
        return;
      }
      const audio = new Audio(url);
      audio.playbackRate = this.currentRate;
      this.audioEl = audio;

      audio.onended = () => {
        if (this.audioEl === audio) this.audioEl = null;
        resolve(myToken === this.runToken);
      };
      audio.onerror = () => {
        if (this.audioEl === audio) this.audioEl = null;
        resolve(false);
      };
      audio.play().catch(() => {
        if (this.audioEl === audio) this.audioEl = null;
        resolve(false);
      });
    });
  }

  private async playSentencesWithBrowser(
    sentences: string[],
    defaultLang: Language,
    options: SpeechSessionOptions,
    myToken: number,
    startIndex: number
  ): Promise<void> {
    if (!isSpeechSupported()) {
      options.callbacks?.onStateChange?.("idle");
      options.callbacks?.onEnd?.();
      return;
    }

    this.fallbackUtteranceActive = true;
    const voices = options.allVoices ?? window.speechSynthesis.getVoices();

    for (let i = startIndex; i < sentences.length; i += 1) {
      if (myToken !== this.runToken) return;
      const sentence = sentences[i];
      const lang = detectTextLanguage(sentence) || defaultLang;
      options.callbacks?.onSentenceStart?.(i, sentence);
      options.callbacks?.onStateChange?.("playing");

      await new Promise<void>((resolve) => {
        if (myToken !== this.runToken) {
          resolve();
          return;
        }
        const utterance = new SpeechSynthesisUtterance(sentence);
        const voice = pickBestVoice(voices, lang, options.voiceURI);
        if (voice) {
          utterance.voice = voice;
          utterance.lang = voice.lang;
        } else {
          utterance.lang = lang === "hi" ? "hi-IN" : "en-US";
        }
        utterance.rate = this.currentRate;
        utterance.pitch = 1;
        utterance.onend = () => resolve();
        utterance.onerror = () => resolve();
        window.speechSynthesis.speak(utterance);
      });
    }

    this.fallbackUtteranceActive = false;
    if (myToken === this.runToken) {
      this.activeCallbacks = null;
      options.callbacks?.onStateChange?.("idle");
      options.callbacks?.onEnd?.();
    }
  }
}

export const naturalVoice = new NaturalVoiceManager();
