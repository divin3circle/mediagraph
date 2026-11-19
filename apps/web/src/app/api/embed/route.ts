import { NextResponse } from "next/server"
import type { MediaType } from "@media-graph/shared"
import {
  buildMediaEmbeddingText,
  generateGeminiEmbedding,
} from "@/lib/embeddings"

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      text?: string
      title?: string
      creator?: string
      mediaType?: MediaType
      vibeTags?: string[]
      moodSummary?: string
      pacing?: string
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
