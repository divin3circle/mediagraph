import { NextResponse } from "next/server"
import { SEED_LIBRARY_ITEMS, type MediaType } from "@media-graph/shared"
import {
  buildMediaEmbeddingText,
  cosineSimilarity,
  deterministicFallbackEmbedding,
  generateGeminiEmbedding,
} from "@/lib/embeddings"

export interface RecommendCandidateInput {
  canonicalId?: string
  title: string
  creator: string
  mediaType: MediaType
  coverUrl?: string
  vibeTags?: string[]
  moodSummary?: string
  pacing?: string
  embedding?: number[]
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      queryText?: string
      queryVector?: number[]
      targetFormat?: MediaType | "all"
      excludeTitles?: string[]
      limit?: number
      candidates?: RecommendCandidateInput[]
    }

    const targetFormat = body.targetFormat ?? "all"
    const maxResults = Math.min(20, Math.max(1, body.limit ?? 6))
    const excluded = new Set((body.excludeTitles ?? []).map((t) => t.toLowerCase()))

    let queryVec = Array.isArray(body.queryVector) && body.queryVector.length > 0
      ? body.queryVector
      : null

    let provider: "gemini" | "local-fallback" | "provided" = "provided"
    if (!queryVec) {
      const text = (body.queryText || "").trim()
      if (!text) {
        return NextResponse.json(
          { error: "Provide 'queryText' or 'queryVector' for recommendation retrieval." },
          { status: 400 },
        )
      }
      const embedded = await generateGeminiEmbedding(text)
      queryVec = embedded.embedding
      provider = embedded.provider
    }

    const pool: RecommendCandidateInput[] =
      body.candidates && body.candidates.length > 0
        ? body.candidates
        : SEED_LIBRARY_ITEMS.map((item) => ({
            canonicalId: item.canonicalId,
            title: item.title,
            creator: item.creator,
            mediaType: item.mediaType,
            coverUrl: item.coverUrl,
            vibeTags: item.vibeTags,
            moodSummary: item.moodSummary,
            pacing: item.pacing,
          }))

    const filtered = pool.filter((item) => {
      if (targetFormat !== "all" && item.mediaType !== targetFormat) return false
      if (excluded.has(item.title.toLowerCase())) return false
      return true
    })

    const scored = filtered.map((item) => {
      const itemVec =
        item.embedding && item.embedding.length > 0
          ? item.embedding
          : deterministicFallbackEmbedding(
              buildMediaEmbeddingText({
                title: item.title,
                creator: item.creator,
                mediaType: item.mediaType,
                vibeTags: item.vibeTags,
                moodSummary: item.moodSummary,
                pacing: item.pacing,
              }),
            )
      const sim = cosineSimilarity(queryVec!, itemVec)
      const matchScore = Math.max(72, Math.min(99, Math.round(80 + sim * 19)))
      return {
        ...item,
        similarity: Number(sim.toFixed(4)),
        matchScore,
      }
    })

    scored.sort((a, b) => b.similarity - a.similarity)

    return NextResponse.json({
      provider,
      results: scored.slice(0, maxResults),
    })
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 })
  }
}
