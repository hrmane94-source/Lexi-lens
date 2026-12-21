import { Language } from "../types";

export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function getVoicesForLanguage(
  allVoices: SpeechSynthesisVoice[],
  lang: Language
): SpeechSynthesisVoice[] {
  const prefix = lang === "hi" ? "hi" : "en";
  return allVoices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
}

export function pickBestVoice(
  allVoices: SpeechSynthesisVoice[],
  lang: Language,
  preferredURI?: string
): SpeechSynthesisVoice | null {
  if (allVoices.length === 0) return null;
  if (preferredURI) {
    const found = allVoices.find((v) => v.voiceURI === preferredURI);
    if (found) return found;
  }

  const matching = getVoicesForLanguage(allVoices, lang);
  if (matching.length > 0) {
    // Prefer a natural/local matching voice
    const preferred =
      lang === "hi"
        ? matching.find((v) => v.lang.toLowerCase() === "hi-in") ?? matching[0]
        : matching.find((v) => v.localService && v.lang.toLowerCase().includes("en-in")) ??
          matching.find((v) => v.localService && v.lang.toLowerCase().includes("en-us")) ??
          matching.find((v) => v.localService && v.lang.toLowerCase().includes("en-gb")) ??
          matching[0];
    return preferred;
  }

  return allVoices.find((v) => v.default) ?? allVoices[0];
}

export function speakSingleText(
  text: string,
  options: {
    lang: Language;
    rate?: number;
    voiceURI?: string;
    allVoices?: SpeechSynthesisVoice[];
    onEnd?: () => void;
  }
): void {
  if (!isSpeechSupported() || !text.trim()) return;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("lexilens-stop-natural-voice"));
  }
  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text.trim());
  const voices = options.allVoices ?? window.speechSynthesis.getVoices();
  const voice = pickBestVoice(voices, options.lang, options.voiceURI);

  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = options.lang === "hi" ? "hi-IN" : "en-US";
  }

  utterance.rate = options.rate ?? 0.9;
  utterance.pitch = 1;
  if (options.onEnd) {
    utterance.onend = options.onEnd;
    utterance.onerror = options.onEnd;
  }
  window.speechSynthesis.speak(utterance);
}

export function stopSpeech(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("lexilens-stop-natural-voice"));
  }
  if (!isSpeechSupported()) return;
  window.speechSynthesis.cancel();
}
