import { NextResponse } from "next/server"
import type { MediaType } from "@media-graph/shared"
import {
  buildMediaEmbeddingText,
  generateGeminiEmbedding,
} from "@/lib/embeddings"

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      texts?: string[]
      text?: string
      title?: string
      creator?: string
      mediaType?: MediaType
      vibeTags?: string[]
      moodSummary?: string
      pacing?: string
    }

    if (Array.isArray(body.texts)) {
      const texts = body.texts
        .map((t) => (typeof t === "string" ? t.trim() : ""))
        .filter((t) => t.length > 0)
      if (texts.length === 0) {
        return NextResponse.json(
          { error: "Provide at least one text to embed." },
          { status: 400 },
        )
      }
      const results = await Promise.all(texts.map((t) => generateGeminiEmbedding(t)))
      return NextResponse.json({
        embeddings: results.map((r) => r.embedding),
        dimensions: results[0]?.embedding.length ?? 0,
        provider: results.some((r) => r.provider === "gemini") ? "gemini" : "local-fallback",
      })
    }

    const inputText =
      body.text?.trim() ||
      (body.title
        ? buildMediaEmbeddingText({
            title: body.title,
            creator: body.creator,
            mediaType: body.mediaType,
            vibeTags: body.vibeTags,
            moodSummary: body.moodSummary,
            pacing: body.pacing,
          })
        : "")

    if (!inputText) {
      return NextResponse.json(
        { error: "Provide either 'text' or 'title' to generate an embedding." },
        { status: 400 },
      )
    }

    const result = await generateGeminiEmbedding(inputText)
    return NextResponse.json({
      embedding: result.embedding,
      dimensions: result.embedding.length,
      provider: result.provider,
    })
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 })
  }
}
