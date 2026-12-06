import { GoogleGenAI } from "@google/genai";
import { EMBEDDING_DIMENSIONS, getServerConfig } from "./env";

const STOP_WORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "were", "was", "are",
  "have", "has", "had", "into", "about", "what", "when", "where", "which",
  "who", "how", "why", "our", "your", "their", "they", "them", "will",
  "would", "could", "should", "been", "being", "than", "then", "also",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function fnv1aHash(str: string, seed = 2166136261): number {
  let hash = seed >>> 0;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Deterministic 768-dim sparse-hashed embedding used in Demo Mode or when
 * Gemini API credentials are unavailable.
 */
export function buildDeterministicEmbedding(
  text: string,
  dimensions = EMBEDDING_DIMENSIONS
): number[] {
  const vec = new Float64Array(dimensions);
  const tokens = tokenize(text);

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const idx = fnv1aHash(token) % dimensions;
    const sign = fnv1aHash(token, 97) % 2 === 0 ? 1 : -1;
    vec[idx] += sign * 1.4;

    if (i + 1 < tokens.length) {
      const bigram = `${token}_${tokens[i + 1]}`;
      const bIdx = fnv1aHash(bigram, 313) % dimensions;
      vec[bIdx] += 1.1;
    }

    if (token.length >= 4) {
      for (let c = 0; c <= token.length - 3; c++) {
        const tri = token.slice(c, c + 3);
        const tIdx = fnv1aHash(tri, 701) % dimensions;
        vec[tIdx] += 0.35;
      }
    }
  }

  let norm = 0;
  for (let i = 0; i < dimensions; i++) {
    norm += vec[i] * vec[i];
  }
  norm = Math.sqrt(norm);
  if (norm === 0) {
    return Array.from(vec);
  }
  const normalized = new Array<number>(dimensions);
  for (let i = 0; i < dimensions; i++) {
    normalized[i] = Number((vec[i] / norm).toFixed(6));
  }
  return normalized;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a.length || !b.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export function lexicalOverlapScore(query: string, content: string): number {
  const qTokens = new Set(tokenize(query));
  if (qTokens.size === 0) return 0;
  const cTokens = new Set(tokenize(content));
  let hits = 0;
  for (const tok of qTokens) {
    if (cTokens.has(tok)) hits++;
  }
  return hits / qTokens.size;
}

export async function generateEmbedding(text: string): Promise<number[]> {
  const cfg = getServerConfig();
  if (!cfg.isGeminiConfigured) {
    return buildDeterministicEmbedding(text);
  }

  try {
    const ai = new GoogleGenAI({ apiKey: cfg.geminiApiKey });
    const response = await ai.models.embedContent({
      model: cfg.geminiEmbeddingModel,
      contents: text,
      config: {
        outputDimensionality: EMBEDDING_DIMENSIONS,
      },
    });
    const values = response.embeddings?.[0]?.values;
    if (Array.isArray(values) && values.length === EMBEDDING_DIMENSIONS) {
      return values;
    }
    return buildDeterministicEmbedding(text);
  } catch (err) {
    console.warn("Gemini embedding fallback triggered:", err);
    return buildDeterministicEmbedding(text);
  }
}

export async function generateEmbeddingsBatch(
  texts: string[]
): Promise<number[][]> {
  if (texts.length === 0) return [];
  const cfg = getServerConfig();
  if (!cfg.isGeminiConfigured) {
    return texts.map((t) => buildDeterministicEmbedding(t));
  }

  try {
    const ai = new GoogleGenAI({ apiKey: cfg.geminiApiKey });
    const response = await ai.models.embedContent({
      model: cfg.geminiEmbeddingModel,
      contents: texts,
      config: {
        outputDimensionality: EMBEDDING_DIMENSIONS,
      },
    });
    const embeddings = response.embeddings || [];
    if (embeddings.length === texts.length) {
      return embeddings.map((item, idx) =>
        item.values && item.values.length === EMBEDDING_DIMENSIONS
          ? item.values
          : buildDeterministicEmbedding(texts[idx])
      );
    }
  } catch (err) {
    console.warn("Gemini batch embedding fallback triggered:", err);
  }

  return texts.map((t) => buildDeterministicEmbedding(t));
}
