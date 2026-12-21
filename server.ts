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

const ALLOWED_EXTRACT_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

const MAX_BASE64_LENGTH = 16 * 1024 * 1024; // ~12MB decoded binary
const MAX_SYLLABLE_WORDS = 60;
const MAX_WORD_LENGTH = 60;
const MAX_CONTEXT_LENGTH = 600;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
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
        ? "आप छात्रों के लिए बहुत सरल, शांत और छोटे शब्दों में अर्थ बताते हैं। केवल एक छोटी पंक्ति में शब्द का आसान अर्थ हिंदी में लिखें। कोई कठिन व्याकरण शब्द या लंबा पैराग्राफ न लिखें। कभी किसी परीक्षा प्रश्न का उत्तर न दें और कभी कोई चिकित्सकीय सलाह या निदान न दें।"
        : "You explain single words to students in one very short, calm, plain-language sentence. Keep it under 16 words, warm, and easy to read. Never answer exam questions, never diagnose dyslexia, and never include dictionary abbreviations.";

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
