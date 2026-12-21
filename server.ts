import "dotenv/config";
import express, { type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const MODEL_NAME = "gemini-helium";
const TTS_FLASH_MODEL = "gemini-3.8-flash-tts";
const TTS_LITE_MODEL = "gemini-3.8-flash-lite-tts";

const ALLOWED_EXTRACT_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

const ALLOWED_SCREEN_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const MAX_BASE64_LENGTH = 16 * 1024 * 1024; // ~12MB decoded binary
const MAX_SYLLABLE_WORDS = 60;
const MAX_WORD_LENGTH = 60;
const MAX_CONTEXT_LENGTH = 600;
const MAX_TTS_TEXT_LENGTH = 1200;

let cachedAi: GoogleGenAI | null = null;
let cachedAudioAi: GoogleGenAI | null = null;
let cachedKeyUsed = "";

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  if (!cachedAi || cachedKeyUsed !== apiKey) {
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
    cachedAudioAi = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
    cachedKeyUsed = apiKey;
  }
  return cachedAi;
}

function getGeminiAudioClient(): GoogleGenAI | null {
  getGeminiClient();
  return cachedAudioAi;
}

function getFriendlyApiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (lower.includes("api_key_invalid") || lower.includes("permission_denied") || lower.includes("403")) {
    return {
      status: 503,
      message: "The reading helper could not connect right now. Please check that the API key is set up in Settings > Secrets, then try again.",
    };
  }
  if (lower.includes("resource_exhausted") || lower.includes("429") || lower.includes("quota")) {
    return {
      status: 429,
      message: "Too many reading requests came in at once. Wait a few gentle seconds and tap Try again.",
    };
  }
  if (lower.includes("timeout") || lower.includes("deadline") || lower.includes("network") || lower.includes("fetch")) {
    return {
      status: 502,
      message: "The connection took a little too long. Check your internet and tap Try again.",
    };
  }
  return {
    status: 502,
    message: "Something went wrong while helping with this text. Please tap Try again.",
  };
}

function sanitizeBase64(input: string): string {
  const commaIdx = input.indexOf(",");
  const raw = commaIdx >= 0 && input.slice(0, commaIdx).includes("base64")
    ? input.slice(commaIdx + 1)
    : input;
  return raw.replace(/\s+/g, "");
}

function isValidBase64(value: string): boolean {
  return value.length > 0 && /^[A-Za-z0-9+/=]+$/.test(value);
}

function parseJsonSafely<T>(rawText: string | undefined, fallback: T): T {
  if (!rawText) return fallback;
  const trimmed = rawText.trim();
  // Strip markdown code fences if ever returned
  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

async function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "20mb" }));

  // Lightweight health check
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true, configured: Boolean(process.env.GEMINI_API_KEY?.trim()) });
  });

  // 1. Extract text from photo or PDF (English or Hindi)
  app.post("/api/extract", async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "The reading helper needs a Gemini API key in Settings > Secrets before it can read photos or PDFs.",
      });
      return;
    }

    const body = req.body as {
      dataBase64?: unknown;
      mimeType?: unknown;
      languageHint?: unknown;
    };

    if (typeof body.dataBase64 !== "string" || typeof body.mimeType !== "string") {
      res.status(400).json({ error: "Please choose a clear image or PDF file to read." });
      return;
    }

    const mimeType = body.mimeType.trim().toLowerCase() === "image/jpg"
      ? "image/jpeg"
      : body.mimeType.trim().toLowerCase();

    if (!ALLOWED_EXTRACT_MIMES.has(mimeType)) {
      res.status(400).json({
        error: "That file type is not supported yet. Please upload a JPG, PNG, WebP image, or a PDF.",
      });
      return;
    }

    const cleanData = sanitizeBase64(body.dataBase64);
    if (!cleanData || !isValidBase64(cleanData)) {
      res.status(400).json({ error: "We could not read that file. Please try choosing it again." });
      return;
    }
    if (cleanData.length > MAX_BASE64_LENGTH) {
      res.status(413).json({ error: "That file is a bit too big. Please try a smaller photo or PDF (under 12 MB)." });
      return;
    }

    const languageHint = body.languageHint === "hi" ? "hi" : "en";
    const isPdf = mimeType === "application/pdf";

    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        store: false,
        system_instruction:
          "You are a careful reading assistant for students. Transcribe all visible text faithfully from the image or PDF exactly as written, in English and/or Hindi (Devanagari). Preserve paragraph breaks and natural reading order. Keep Hindi matras, conjuncts, and punctuation accurate. Do NOT answer questions, do NOT summarize, do NOT explain, and do NOT invent missing words. If the image has no readable text, return an empty string for text.",
        input: [
          {
            type: isPdf ? "document" : "image",
            mime_type: mimeType,
            data: cleanData,
          },
          {
            type: "text",
            text: `Extract all readable text accurately. The student currently has their app language set to ${
              languageHint === "hi" ? "Hindi" : "English"
            }, though the page may contain English, Hindi, or both. Return JSON with fields "text" and "detectedLanguage" ("en", "hi", or "mixed").`,
          },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              text: {
                type: "string",
                description: "The faithfully extracted text with paragraph breaks preserved.",
              },
              detectedLanguage: {
                type: "string",
                description: "Detected primary language: en, hi, or mixed.",
              },
            },
            required: ["text", "detectedLanguage"],
          },
        },
        generation_config: {
          thinking_level: "low",
        },
      });

      const parsed = parseJsonSafely<{ text?: string; detectedLanguage?: string }>(
        interaction.output_text,
        { text: interaction.output_text?.trim() ?? "", detectedLanguage: languageHint }
      );

      const text = typeof parsed.text === "string" ? parsed.text.trim() : "";
      const detectedLanguage =
        parsed.detectedLanguage === "hi" || parsed.detectedLanguage === "en" || parsed.detectedLanguage === "mixed"
          ? parsed.detectedLanguage
          : languageHint;

      res.json({ text, detectedLanguage });
    } catch (err) {
      console.error("Extract error:", err);
      const mapped = getFriendlyApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 2. Split words into syllables (English) or akshara / reading chunks (Hindi)
  app.post("/api/syllables", async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "The syllable helper needs a Gemini API key in Settings > Secrets.",
      });
      return;
    }

    const body = req.body as { words?: unknown; language?: unknown };
    if (!Array.isArray(body.words)) {
      res.status(400).json({ error: "Please provide a list of words to split." });
      return;
    }

    const language = body.language === "hi" ? "hi" : "en";
    const uniqueWords = Array.from(
      new Set(
        body.words
          .filter((w): w is string => typeof w === "string")
          .map((w) => w.trim())
          .filter((w) => w.length > 0 && w.length <= MAX_WORD_LENGTH)
      )
    ).slice(0, MAX_SYLLABLE_WORDS);

    if (uniqueWords.length === 0) {
      res.json({ syllables: {} });
      return;
    }

    const instruction =
      language === "hi"
        ? "You split Hindi (Devanagari) words into natural, easy-to-read akshara/syllable chunks for students with dyslexia. Keep every consonant with its matra/vowel mark together, and handle conjuncts cleanly so joining the parts always reproduces the original word exactly (for example: विद्यालय -> [\"वि\", \"द्या\", \"ल\", \"य\"], किताब -> [\"कि\", \"ता\", \"ब\"], नमस्ते -> [\"न\", \"म\", \"स्ते\"]). Return every requested word."
        : "You split English words into clear, pronounceable syllables for students with dyslexia. Keep the exact spelling when the parts are joined together (for example: understanding -> [\"un\", \"der\", \"stand\", \"ing\"], beautiful -> [\"beau\", \"ti\", \"ful\"], cat -> [\"cat\"]). For short single-syllable words, return a 1-item array with the word itself. Return every requested word.";

    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        store: false,
        system_instruction: instruction,
        input: JSON.stringify({ words: uniqueWords }),
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              items: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    word: { type: "string" },
                    parts: {
                      type: "array",
                      items: { type: "string" },
                    },
                  },
                  required: ["word", "parts"],
                },
              },
            },
            required: ["items"],
          },
        },
        generation_config: {
          thinking_level: "low",
        },
      });

      const parsed = parseJsonSafely<{ items?: Array<{ word?: string; parts?: string[] }> }>(
        interaction.output_text,
        { items: [] }
      );

      const syllables: Record<string, string[]> = {};
      for (const item of parsed.items ?? []) {
        if (typeof item.word !== "string" || !Array.isArray(item.parts)) continue;
        const cleanParts = item.parts
          .filter((p): p is string => typeof p === "string" && p.trim().length > 0)
          .map((p) => p.trim());
        if (cleanParts.length > 0) {
          syllables[item.word] = cleanParts;
          syllables[item.word.toLowerCase()] = cleanParts;
        }
      }

      res.json({ syllables });
    } catch (err) {
      console.error("Syllables error:", err);
      const mapped = getFriendlyApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 3. One-line simple word meaning in English or Hindi
  app.post("/api/meaning", async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "The word meaning helper needs a Gemini API key in Settings > Secrets.",
      });
      return;
    }

    const body = req.body as {
      word?: unknown;
      contextSentence?: unknown;
      language?: unknown;
    };

    if (typeof body.word !== "string") {
      res.status(400).json({ error: "Please tap a word to see its meaning." });
      return;
    }

    const word = body.word.trim().slice(0, MAX_WORD_LENGTH);
    if (!word) {
      res.status(400).json({ error: "Please tap a word to see its meaning." });
      return;
    }

    const contextSentence =
      typeof body.contextSentence === "string"
        ? body.contextSentence.trim().slice(0, MAX_CONTEXT_LENGTH)
        : "";
    const language = body.language === "hi" ? "hi" : "en";

    const systemInstruction =
      language === "hi"
        ? "आप छात्रों के लिए बहुत सरल, शांत और बोलचाल के छोटे शब्दों में अर्थ बताते हैं। केवल एक छोटी पंक्ति में शब्द का आसान अर्थ हिंदी में लिखें। कोई कठिन व्याकरण शब्द, लंबा पैराग्राफ या रोबोटिक शुरुआत न लिखें। कभी किसी परीक्षा प्रश्न का उत्तर न दें और कभी कोई चिकित्सकीय सलाह या निदान न दें।"
        : "You explain single words to students like a patient older friend in one very short, calm, spoken sentence. Keep it under 16 words, warm, and everyday. Never say 'Certainly!' or 'As an AI', never answer exam questions, never diagnose dyslexia, and never include dictionary abbreviations.";

    const prompt = contextSentence
      ? `Word: "${word}"\nSentence where it appears: "${contextSentence}"\nGive a one-line simple meaning in ${
          language === "hi" ? "Hindi" : "English"
        }.`
      : `Word: "${word}"\nGive a one-line simple meaning in ${
          language === "hi" ? "Hindi" : "English"
        }.`;

    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        store: false,
        system_instruction: systemInstruction,
        input: prompt,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              simpleMeaning: {
                type: "string",
                description: "A single short plain-language line explaining the word.",
              },
            },
            required: ["simpleMeaning"],
          },
        },
        generation_config: {
          thinking_level: "low",
        },
      });

      const parsed = parseJsonSafely<{ simpleMeaning?: string }>(interaction.output_text, {
        simpleMeaning: interaction.output_text?.trim() ?? "",
      });

      res.json({
        word,
        simpleMeaning:
          typeof parsed.simpleMeaning === "string" ? parsed.simpleMeaning.trim() : "",
      });
    } catch (err) {
      console.error("Meaning error:", err);
      const mapped = getFriendlyApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 4. Live Screen Reader ("Screen Buddy"): explain ONLY the tapped or boxed spot
  app.post("/api/screen/explain", async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "Screen Buddy needs a Gemini API key in Settings > Secrets.",
      });
      return;
    }

    const body = req.body as {
      frameBase64?: unknown;
      cropBase64?: unknown;
      mimeType?: unknown;
      tapX?: unknown;
      tapY?: unknown;
      selectionBox?: unknown;
      language?: unknown;
      simplerMode?: unknown;
    };

    if (typeof body.frameBase64 !== "string" || typeof body.cropBase64 !== "string") {
      res.status(400).json({ error: "Please tap on the screen mirror to read a spot." });
      return;
    }

    const rawMime =
      typeof body.mimeType === "string" ? body.mimeType.trim().toLowerCase() : "image/jpeg";
    const mimeType = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
    if (!ALLOWED_SCREEN_MIMES.has(mimeType)) {
      res.status(400).json({ error: "Unsupported screen capture image format." });
      return;
    }

    const cleanFrame = sanitizeBase64(body.frameBase64);
    const cleanCrop = sanitizeBase64(body.cropBase64);
    if (!cleanFrame || !isValidBase64(cleanFrame) || !cleanCrop || !isValidBase64(cleanCrop)) {
      res.status(400).json({ error: "We could not read that captured frame. Please tap again." });
      return;
    }
    if (cleanFrame.length > MAX_BASE64_LENGTH || cleanCrop.length > MAX_BASE64_LENGTH) {
      res.status(413).json({ error: "Captured frame is too large. Please try again." });
      return;
    }

    const clamp01 = (v: unknown, fallback: number): number => {
      const n = typeof v === "number" && Number.isFinite(v) ? v : fallback;
      return Math.min(1, Math.max(0, n));
    };

    const tapX = clamp01(body.tapX, 0.5);
    const tapY = clamp01(body.tapY, 0.5);
    const language = body.language === "hi" ? "hi" : "en";
    const simplerMode = Boolean(body.simplerMode);

    let selectionBox: { x: number; y: number; width: number; height: number } | null = null;
    if (body.selectionBox && typeof body.selectionBox === "object") {
      const sb = body.selectionBox as Record<string, unknown>;
      const x = clamp01(sb.x, 0);
      const y = clamp01(sb.y, 0);
      const width = clamp01(sb.width, 0);
      const height = clamp01(sb.height, 0);
      if (width > 0.01 && height > 0.01) {
        selectionBox = { x, y, width, height };
      }
    }

    const systemInstruction = `You are Lexi, a patient, warm older friend sitting beside a student with dyslexia.
You are given TWO images:
1) The full screen capture.
2) A zoomed-in crop around the exact spot the student tapped${selectionBox ? " or drew a box around" : ""}.

Your job:
- Identify ONLY the single word, button label, sentence, or small text block right at the tapped spot${selectionBox ? " (inside the dragged box)" : ""}. NEVER read or summarize the whole page.
- Transcribe "exactText" faithfully as written on screen (English, Hindi Devanagari, or mixed). Do NOT invent words and do NOT alter the exact text.
- Return "boundingBox" in normalized 0..1 coordinates relative to the FULL screen image (x, y = top-left corner, width, height) tightly wrapping the selected text.
- Write "simpleMeaning" in a warm, spoken style: short sentences, everyday words, natural ${language === "hi" ? "Hindi or English matching the text" : "English or Hindi matching the text"}. Never start with "Certainly!", "Sure!", "Here is", or "As an AI".${
      simplerMode
        ? " Explain it even more simply, using short everyday words as if talking calmly to a younger student."
        : ""
    }
- ACADEMIC INTEGRITY & SAFETY: Explain only what the text means or what a button/question is asking. NEVER solve, answer, or give hints to the answer of exam, quiz, or homework questions. Never give medical advice or diagnose dyslexia.
- Return up to 4 tricky words from "exactText" in "hardWords" (each with word, pronounceable syllables or Hindi akshara chunks that join back to the word, and a very short spoken meaning under 10 words).
- Return "confidence" from 0 to 1. If there is no readable text at that spot, or it is too blurry/ambiguous to be sure which text the student meant, set confidence below 0.5 and exactText to "". Never guess.`;

    const locationPrompt = selectionBox
      ? `The student dragged a box on the full frame at normalized coordinates x=${selectionBox.x.toFixed(3)}, y=${selectionBox.y.toFixed(3)}, width=${selectionBox.width.toFixed(3)}, height=${selectionBox.height.toFixed(3)}. The second image is that exact cropped box.`
      : `The student tapped on the full frame at normalized coordinates x=${tapX.toFixed(3)}, y=${tapY.toFixed(3)}. The second image is zoomed around that tap.`;

    try {
      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        store: false,
        system_instruction: systemInstruction,
        input: [
          {
            type: "image",
            mime_type: mimeType,
            data: cleanFrame,
          },
          {
            type: "image",
            mime_type: mimeType,
            data: cleanCrop,
          },
          {
            type: "text",
            text: `${locationPrompt} Return JSON with exactText, boundingBox, simpleMeaning, hardWords, confidence, and detectedLanguage ("en", "hi", or "mixed").`,
          },
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              exactText: { type: "string" },
              boundingBox: {
                type: "object",
                properties: {
                  x: { type: "number" },
                  y: { type: "number" },
                  width: { type: "number" },
                  height: { type: "number" },
                },
                required: ["x", "y", "width", "height"],
              },
              simpleMeaning: { type: "string" },
              hardWords: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    word: { type: "string" },
                    syllables: {
                      type: "array",
                      items: { type: "string" },
                    },
                    meaning: { type: "string" },
                  },
                  required: ["word", "syllables", "meaning"],
                },
              },
              confidence: { type: "number" },
              detectedLanguage: { type: "string" },
            },
            required: [
              "exactText",
              "boundingBox",
              "simpleMeaning",
              "hardWords",
              "confidence",
              "detectedLanguage",
            ],
          },
        },
        generation_config: {
          thinking_level: "low",
        },
      });

      const fallbackBox = selectionBox ?? {
        x: Math.max(0, tapX - 0.1),
        y: Math.max(0, tapY - 0.04),
        width: 0.2,
        height: 0.08,
      };

      const parsed = parseJsonSafely<{
        exactText?: string;
        boundingBox?: { x?: number; y?: number; width?: number; height?: number };
        simpleMeaning?: string;
        hardWords?: Array<{ word?: string; syllables?: string[]; meaning?: string }>;
        confidence?: number;
        detectedLanguage?: string;
      }>(interaction.output_text, {});

      const exactText = typeof parsed.exactText === "string" ? parsed.exactText.trim() : "";
      const rawBox = parsed.boundingBox ?? fallbackBox;
      const boxX = clamp01(rawBox.x, fallbackBox.x);
      const boxY = clamp01(rawBox.y, fallbackBox.y);
      const boxW = Math.min(1 - boxX, Math.max(0.02, clamp01(rawBox.width, fallbackBox.width)));
      const boxH = Math.min(1 - boxY, Math.max(0.02, clamp01(rawBox.height, fallbackBox.height)));

      const hardWords = Array.isArray(parsed.hardWords)
        ? parsed.hardWords
            .filter((hw) => hw && typeof hw.word === "string" && hw.word.trim().length > 0)
            .slice(0, 4)
            .map((hw) => ({
              word: hw.word!.trim(),
              syllables: Array.isArray(hw.syllables)
                ? hw.syllables.filter((s): s is string => typeof s === "string" && s.trim().length > 0)
                : [hw.word!.trim()],
              meaning: typeof hw.meaning === "string" ? hw.meaning.trim() : "",
            }))
        : [];

      const confidence =
        typeof parsed.confidence === "number" && Number.isFinite(parsed.confidence)
          ? Math.min(1, Math.max(0, parsed.confidence))
          : exactText
            ? 0.7
            : 0.2;

      const detectedLanguage =
        parsed.detectedLanguage === "hi" ||
        parsed.detectedLanguage === "en" ||
        parsed.detectedLanguage === "mixed"
          ? parsed.detectedLanguage
          : language;

      res.json({
        exactText,
        boundingBox: { x: boxX, y: boxY, width: boxW, height: boxH },
        simpleMeaning: typeof parsed.simpleMeaning === "string" ? parsed.simpleMeaning.trim() : "",
        hardWords,
        confidence,
        detectedLanguage,
      });
    } catch (err) {
      console.error("Screen explain error:", err);
      const mapped = getFriendlyApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // 5. Natural Voice TTS using gemini-3.8-flash-tts & gemini-3.8-flash-lite-tts
  const ttsServerCache = new Map<string, { audioBase64: string; mimeType: string; model: string }>();

  app.post("/api/tts", async (req: Request, res: Response) => {
    const audioAi = getGeminiAudioClient();
    if (!audioAi) {
      res.status(503).json({
        error: "Natural voice needs a Gemini API key in Settings > Secrets.",
      });
      return;
    }

    const body = req.body as {
      text?: unknown;
      language?: unknown;
      voiceFeel?: unknown;
      isShortWord?: unknown;
    };

    if (typeof body.text !== "string") {
      res.status(400).json({ error: "Please provide text to speak." });
      return;
    }

    const text = body.text.trim().slice(0, MAX_TTS_TEXT_LENGTH);
    if (!text) {
      res.status(400).json({ error: "Please provide text to speak." });
      return;
    }

    const language = body.language === "hi" ? "hi" : "en";
    const ttsLang = language === "hi" ? "hi-IN" : "en-US";
    const voiceFeel =
      body.voiceFeel === "cheerful" || body.voiceFeel === "storyteller" ? body.voiceFeel : "calm";

    const wordCount = text.split(/\s+/).filter(Boolean).length;
    const useLite = Boolean(body.isShortWord) || (wordCount <= 2 && text.length <= 24);
    const model = useLite ? TTS_LITE_MODEL : TTS_FLASH_MODEL;

    const VOICE_PRESETS = {
      calm: {
        voice: "Kore",
        style:
          "A patient, warm, calm older friend sitting beside a student. Speak at a relaxed pace with natural pauses and gentle softness. Never sound like a newsreader or advertisement.",
      },
      cheerful: {
        voice: "Zephyr",
        style:
          "A warm, encouraging, cheerful older friend sitting beside a student. Speak with a gentle smile in your voice, relaxed pace, natural pauses, and soft emphasis. Never sound like an advertisement or newsreader.",
      },
      storyteller: {
        voice: "Puck",
        style:
          "A warm, expressive storyteller friend sitting beside a student. Speak with gentle warmth, natural rhythm, calm pauses, and soft emphasis. Never sound like a newsreader.",
      },
    } as const;

    const preset = VOICE_PRESETS[voiceFeel];
    const cacheKey = `${model}:${voiceFeel}:${ttsLang}:${text}`;
    const cached = ttsServerCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    try {
      let interaction;
      try {
        interaction = await audioAi.interactions.create({
          model,
          input: [
            {
              type: "text",
              text,
              annotations: [
                {
                  type: "speech_metadata",
                  style: preset.style,
                },
              ],
            },
          ],
          response_format: { type: "audio" },
          generation_config: {
            speech_config: [
              {
                language: ttsLang,
                voice: preset.voice,
              },
            ],
          },
          store: false,
        });
      } catch (firstErr) {
        const msg = firstErr instanceof Error ? firstErr.message.toLowerCase() : String(firstErr).toLowerCase();
        if (model === TTS_FLASH_MODEL && (msg.includes("speaker") || msg.includes("speech_config") || msg.includes("invalid"))) {
          interaction = await audioAi.interactions.create({
            model,
            input: [
              {
                type: "text",
                text: `Lexi: ${text}`,
                annotations: [
                  {
                    type: "speech_metadata",
                    speaker: "Lexi",
                    style: preset.style,
                  },
                ],
              },
            ],
            response_format: { type: "audio" },
            generation_config: {
              speech_config: {
                speakers: [
                  {
                    speaker: "Lexi",
                    voice: preset.voice,
                  },
                ],
              },
            },
            store: false,
          });
        } else {
          throw firstErr;
        }
      }

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: "No audio returned from voice helper." });
        return;
      }

      const payload = {
        audioBase64: audio.data,
        mimeType: audio.mime_type || "audio/wav",
        model,
      };

      if (ttsServerCache.size >= 80) {
        const oldestKey = ttsServerCache.keys().next().value;
        if (oldestKey) ttsServerCache.delete(oldestKey);
      }
      ttsServerCache.set(cacheKey, payload);

      res.json(payload);
    } catch (err) {
      console.error("TTS error:", err);
      const mapped = getFriendlyApiError(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  // Unknown API route handler
  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ error: "That helper endpoint was not found." });
  });

  // Vite middleware in dev, static dist in production
  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname);
    const publicDir = fs.existsSync(path.join(distDir, "index.html"))
      ? distDir
      : path.resolve(__dirname, "dist");
    app.use(express.static(publicDir));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(publicDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`LexiLens server running on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error("Failed to start LexiLens server:", err);
  process.exit(1);
});
