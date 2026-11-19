import {
  generateCrossMediaMatches,
  type CrossMediaMatch,
  type HybridRoutingMode,
  type LibraryItem,
  type MediaType,
} from "@media-graph/shared"
import { getFirebaseServices } from "./firebase"
import { listCatalogRecords } from "./catalog"
import { buildMediaEmbeddingText } from "./embeddings"

export interface VectorRecommendParams {
  sourceItem: LibraryItem
  targetFormat: MediaType | "all"
  routingMode: HybridRoutingMode
  tweakNote?: string
  excludeTitles?: string[]
}

/**
 * Two-stage recommendation pipeline:
 * 1. Semantic Vector Retrieval (/api/recommend over cached catalog + embeddings)
 * 2. Hybrid AI Reranking & Explanation (Chrome Gemini Nano / Cloud Gemini)
 */
export async function fetchVectorRecommendations({
  sourceItem,
  targetFormat,
  routingMode,
  tweakNote,
  excludeTitles = [],
}: VectorRecommendParams): Promise<{
  matches: CrossMediaMatch[]
  retrievalProvider: string
}> {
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

  return {
    matches: aiResult.data,
    retrievalProvider,
  }
}
