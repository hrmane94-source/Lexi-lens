import { WordToken } from "../types";

// Matches Latin/Devanagari words including vowel signs (matras), nuktas, and chandrabindu
const WORD_CHAR_RE = /[\p{L}\p{M}\p{N}]+(?:['’\-][\p{L}\p{M}\p{N}]+)*/u;

export function detectTextLanguage(text: string): "en" | "hi" {
  const devanagariMatches = text.match(/[\u0900-\u097F]/g)?.length ?? 0;
  const latinMatches = text.match(/[A-Za-z]/g)?.length ?? 0;
  return devanagariMatches > latinMatches * 0.4 ? "hi" : "en";
}

export function splitParagraphs(text: string): string[] {
  return text
    .replace(/\r\n/g, "\n")
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
}

function getSentenceAt(paragraph: string, index: number): string {
  const boundaryRe = /[.!?।]+/g;
  let start = 0;
  let end = paragraph.length;
  let match: RegExpExecArray | null;
  while ((match = boundaryRe.exec(paragraph)) !== null) {
    const markerEnd = match.index + match[0].length;
    if (markerEnd <= index) {
      start = markerEnd;
    } else if (match.index >= index) {
      end = markerEnd;
      break;
    }
  }
  return paragraph.slice(start, end).trim();
}

export interface TokenizedDocument {
  fullText: string;
  paragraphs: Array<{
    paragraphIndex: number;
    tokens: WordToken[];
  }>;
  words: WordToken[];
}

export function tokenizeText(rawText: string): TokenizedDocument {
  const paragraphStrings = splitParagraphs(rawText);
  const fullParts: string[] = [];
  const paragraphs: TokenizedDocument["paragraphs"] = [];
  const words: WordToken[] = [];

  let globalOffset = 0;
  let wordCounter = 0;
  const combinedRe = new RegExp(`(${WORD_CHAR_RE.source})|([^\\p{L}\\p{M}\\p{N}]+)`, "gu");

  paragraphStrings.forEach((pText, pIdx) => {
    if (pIdx > 0) {
      fullParts.push("\n\n");
      globalOffset += 2;
    }

    const pTokens: WordToken[] = [];
    let match: RegExpExecArray | null;
    combinedRe.lastIndex = 0;

    while ((match = combinedRe.exec(pText)) !== null) {
      const segment = match[0];
      const localStart = match.index;
      const charStart = globalOffset + localStart;
      const charEnd = charStart + segment.length;
      const isWord = Boolean(match[1]);

      const token: WordToken = {
        id: `t-${pIdx}-${localStart}`,
        text: segment,
        isWord,
        wordIndex: isWord ? wordCounter++ : -1,
        charStart,
        charEnd,
        paragraphIndex: pIdx,
        sentence: isWord ? getSentenceAt(pText, localStart) : "",
      };

      pTokens.push(token);
      if (isWord) {
        words.push(token);
      }
    }

    paragraphs.push({
      paragraphIndex: pIdx,
      tokens: pTokens,
    });
    fullParts.push(pText);
    globalOffset += pText.length;
  });

  return {
    fullText: fullParts.join(""),
    paragraphs,
    words,
  };
}

export function cleanWordKey(word: string): string {
  return word.trim().toLowerCase();
}

export function splitSentences(text: string): string[] {
  const cleaned = text.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];
  const lines = cleaned.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const sentences: string[] = [];
  for (const line of lines) {
    // Split on English/Hindi sentence endings while keeping punctuation attached
    const parts = line.match(/[^.!?।]+(?:[.!?।]+|$)/g);
    if (!parts) {
      sentences.push(line);
    } else {
      for (const p of parts) {
        const trimmed = p.trim();
        if (trimmed) sentences.push(trimmed);
      }
    }
  }
  return sentences.length > 0 ? sentences : [cleaned];
}

