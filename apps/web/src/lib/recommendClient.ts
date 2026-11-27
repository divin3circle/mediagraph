import {
  generateCrossMediaMatches,
  generateSoundtrackScore,
  type CrossMediaMatch,
  type HybridRoutingMode,
  type InferenceTelemetry,
  type LibraryItem,
  type MediaType,
  type SoundtrackCandidate,
} from "@media-graph/shared"
import { getFirebaseServices } from "./firebase"
import { listCatalogRecords } from "./catalog"
import { buildMediaEmbeddingText, cosineSimilarity, deterministicFallbackEmbedding } from "./embeddings"

export interface VectorRecommendParams {
  sourceItem: LibraryItem
  targetFormat: MediaType | "all"
  routingMode: HybridRoutingMode
  tweakNote?: string
  excludeTitles?: string[]
  /** Purely on-device scoring: skip the server embedding call entirely. */
  preferLocalScoring?: boolean
}

/**
 * Two-stage recommendation pipeline:
 * 1. Semantic Vector Retrieval (/api/recommend over cached catalog + embeddings)
 * 2. Hybrid AI Reranking & Explanation (Chrome Gemini Nano / Cloud Gemini)
 */
export interface VectorRecommendResult {
  matches: CrossMediaMatch[]
  retrievalProvider: string
  usedFallback: boolean
  inferenceSource: "on-device" | "cloud"
}

export async function fetchVectorRecommendations({
  sourceItem,
  targetFormat,
  routingMode,
  tweakNote,
  excludeTitles = [],
  preferLocalScoring = false,
}: VectorRecommendParams): Promise<VectorRecommendResult> {
  let retrievalProvider = "hybrid-ai"
  let retrievedContext = ""

  try {
    const catalog = await listCatalogRecords(
      targetFormat === "all" ? undefined : targetFormat,
    )
    const queryText = tweakNote
      ? `${buildMediaEmbeddingText(sourceItem)}. Refinement: ${tweakNote}`
      : buildMediaEmbeddingText(sourceItem)

    const res = await fetch("/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        queryText,
        targetFormat,
        excludeTitles: [sourceItem.title, ...excludeTitles],
        limit: 6,
        candidates: catalog.length > 0 ? catalog : undefined,
      }),
    })

    if (res.ok) {
      const data = (await res.json()) as {
        provider?: string
        results?: Array<{ title: string; creator: string; matchScore: number }>
      }
      if (data.provider) retrievalProvider = data.provider
      if (data.results && data.results.length > 0) {
        retrievedContext = ` Vector candidates: ${data.results
          .slice(0, 4)
          .map((r) => `${r.title} (${r.matchScore}%)`)
          .join(", ")}.`
      }
    }
  } catch {
    // Offline or network error: proceed directly to local/hybrid AI
  }

  const { app } = getFirebaseServices()
  const enrichedSource: LibraryItem =
    tweakNote || retrievedContext
      ? {
          ...sourceItem,
          moodSummary: `${sourceItem.moodSummary}${
            tweakNote ? ` (Refinement: ${tweakNote})` : ""
          }${retrievedContext}`,
        }
      : sourceItem

  const aiResult = await generateCrossMediaMatches(
    enrichedSource,
    targetFormat,
    app,
    routingMode,
  )

  const scoredMatches = await computeSonicFitScores(enrichedSource, aiResult.data, {
    preferLocal: preferLocalScoring,
  })
    .then((scores) =>
      aiResult.data.map((m, i) => ({ ...m, matchScore: scores[i] ?? m.matchScore })),
    )
    .catch(() => aiResult.data)

  return {
    matches: scoredMatches,
    retrievalProvider,
    usedFallback: Boolean(aiResult.telemetry.usedFallback),
    inferenceSource: aiResult.telemetry.source,
  }
}

export interface SoundtrackScoreResult {
  tracks: SoundtrackCandidate[]
  telemetry: InferenceTelemetry
}

/**
 * Full Soundtrack Score pipeline: hybrid AI (Firebase AI Logic) composes a
 * 12-track narrative arc for one film or book, 3 picks per phase.
 */
export async function fetchSoundtrackScore({
  sourceItem,
  routingMode,
  tweakNote,
}: {
  sourceItem: LibraryItem
  routingMode: HybridRoutingMode
  tweakNote?: string
}): Promise<SoundtrackScoreResult> {
  const { app } = getFirebaseServices()
  const result = await generateSoundtrackScore(sourceItem, app, routingMode, tweakNote)
  return { tracks: result.data, telemetry: result.telemetry }
}

const SONIC_FIT_FLOOR = 70

function sonicFitPercent(cosine: number): number {
  return Math.max(SONIC_FIT_FLOOR, Math.min(99, Math.round(SONIC_FIT_FLOOR + cosine * 29)))
}

/**
 * Re-scores soundtrack candidates with real embedding similarity against the
 * source work. Uses the server Gemini embeddings when reachable and a local
 * deterministic vector model otherwise, so scoring always succeeds.
 */
export async function computeSonicFitScores(
  sourceItem: LibraryItem,
  candidates: Array<{ title: string; creator: string; sharedVibes?: string[]; reason?: string }>,
  opts: { preferLocal?: boolean } = {},
): Promise<number[]> {
  const sourceText = buildMediaEmbeddingText({
    title: sourceItem.title,
    creator: sourceItem.creator,
    mediaType: sourceItem.mediaType,
    vibeTags: sourceItem.vibeTags,
    moodSummary: sourceItem.moodSummary,
    pacing: sourceItem.pacing,
  })
  const candidateTexts = candidates.map((c) =>
    buildMediaEmbeddingText({
      title: c.title,
      creator: c.creator,
      mediaType: "music",
      vibeTags: c.sharedVibes,
      moodSummary: c.reason,
    }),
  )

  let sourceVec: number[]
  let candidateVecs: number[][]
  if (opts.preferLocal) {
    sourceVec = deterministicFallbackEmbedding(sourceText)
    candidateVecs = candidateTexts.map((t) => deterministicFallbackEmbedding(t))
  } else {
    try {
      const res = await fetch("/api/embed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texts: [sourceText, ...candidateTexts] }),
        signal: AbortSignal.timeout(8000),
      })
      if (!res.ok) throw new Error("embed failed")
      const data = (await res.json()) as { embeddings?: number[][] }
      const vectors = data.embeddings ?? []
      if (vectors.length !== candidateTexts.length + 1) throw new Error("embed count mismatch")
      sourceVec = vectors[0]
      candidateVecs = vectors.slice(1)
    } catch {
      sourceVec = deterministicFallbackEmbedding(sourceText)
      candidateVecs = candidateTexts.map((t) => deterministicFallbackEmbedding(t))
    }
  }

  return candidateVecs.map((vec) => sonicFitPercent(cosineSimilarity(sourceVec, vec)))
}
