import { humanVibeTags, type MediaType } from "@media-graph/shared"

export const EMBEDDING_DIMENSIONS = 768

export interface EmbeddableMediaInput {
  title: string
  creator?: string
  mediaType?: MediaType
  vibeTags?: string[]
  moodSummary?: string
  pacing?: string
}

export function buildMediaEmbeddingText(input: EmbeddableMediaInput): string {
  const humanTags = humanVibeTags(input.vibeTags ?? [])
  const parts = [
    input.mediaType ? `Format: ${input.mediaType}` : "",
    `Title: ${input.title}`,
    input.creator ? `Creator: ${input.creator}` : "",
    input.pacing ? `Pacing: ${input.pacing}` : "",
    humanTags.length ? `Vibes: ${humanTags.join(", ")}` : "",
    input.moodSummary ? `Mood & Atmosphere: ${input.moodSummary}` : "",
  ].filter(Boolean)
  return parts.join(". ")
}

export function normalizeVector(vec: number[]): number[] {
  const norm = Math.hypot(...vec)
  if (!norm || !Number.isFinite(norm)) return vec
  return vec.map((v) => v / norm)
}

export function deterministicFallbackEmbedding(
  text: string,
  dimensions = EMBEDDING_DIMENSIONS,
): number[] {
  const structuralTokens = new Set([
    "format",
    "title",
    "creator",
    "pacing",
    "vibes",
    "mood",
    "atmosphere",
  ])
  const vec = new Array<number>(dimensions).fill(0)
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .filter((token) => !structuralTokens.has(token))

  for (const token of tokens) {
    let h1 = 2166136261
    let h2 = 2166136261 ^ 0x9e3779b9
    for (let i = 0; i < token.length; i++) {
      const code = token.charCodeAt(i)
      h1 = Math.imul(h1 ^ code, 16777619)
      h2 = Math.imul(h2 ^ (code * (i + 1)), 16777619)
    }
    const idx1 = Math.abs(h1) % dimensions
    const idx2 = Math.abs(h2) % dimensions
    vec[idx1] += 1
    vec[idx2] += h1 % 2 === 0 ? 0.5 : -0.5
  }

  return normalizeVector(vec)
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length)
  if (len === 0) return 0
  let dot = 0
  let magA = 0
  let magB = 0
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i]
    magA += a[i] * a[i]
    magB += b[i] * b[i]
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB)
  return denom ? dot / denom : 0
}

export function computeCentroidVector(vectors: number[][]): number[] {
  if (vectors.length === 0) return []
  const dims = vectors[0].length
  const sum = new Array<number>(dims).fill(0)
  for (const vec of vectors) {
    for (let i = 0; i < dims; i++) {
      sum[i] += vec[i] ?? 0
    }
  }
  return normalizeVector(sum.map((v) => v / vectors.length))
}

export async function generateGeminiEmbedding(text: string): Promise<{
  embedding: number[]
  provider: "gemini" | "local-fallback"
}> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey || !text.trim()) {
    return {
      embedding: deterministicFallbackEmbedding(text),
      provider: "local-fallback",
    }
  }

  const models = ["text-embedding-004", "gemini-embedding-001"]
  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: `models/${model}`,
            content: { parts: [{ text }] },
            outputDimensionality: EMBEDDING_DIMENSIONS,
          }),
        },
      )
      if (!res.ok) continue
      const data = (await res.json()) as { embedding?: { values?: number[] } }
      const values = data.embedding?.values
      if (Array.isArray(values) && values.length > 0) {
        return {
          embedding: normalizeVector(values.slice(0, EMBEDDING_DIMENSIONS)),
          provider: "gemini",
        }
      }
    } catch {
      // Try next model or fall back cleanly
    }
  }

  return {
    embedding: deterministicFallbackEmbedding(text),
    provider: "local-fallback",
  }
}
