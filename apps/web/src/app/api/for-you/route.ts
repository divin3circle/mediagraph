import { NextResponse } from "next/server"
import {
  buildMediaEmbeddingText,
  cosineSimilarity,
  deterministicFallbackEmbedding,
} from "@/lib/embeddings"
import {
  CURATED_CROSS_MEDIA_POOL,
  enrichPicksBatch,
  type CuratedPickInput,
  type SeedInput,
} from "@/lib/forYouEnricher"

async function generateWithGemini(
  seeds: SeedInput[],
  connectedPlatforms: string[],
  excludeTitles: string[],
): Promise<CuratedPickInput[] | null> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return null

  const seedSummary =
    seeds.length > 0
      ? seeds
          .map((s) => `${s.title} (${s.mediaType}${s.creator ? ` by ${s.creator}` : ""})`)
          .join(", ")
      : "Blade Runner 2049 (movie), In Rainbows (music), Dune (book)"

  const excludeNote =
    excludeTitles.length > 0
      ? `\nAlso DO NOT recommend any of these previously shown titles: ${excludeTitles.slice(0, 40).join(", ")}.`
      : ""

  const prompt = `You are Media Graph's cross-media taste curator.
User's selected seeds: ${seedSummary}.
User's connected platforms: ${connectedPlatforms.join(", ") || "none specified"}.${excludeNote}

Curate exactly 9 NEW recommendations (3 "movie", 3 "book", 3 "music") that bridge the moods, themes, and aesthetics of their seeds.
Do NOT repeat any title from their seeds.
Return ONLY valid JSON: an array of 9 objects, each with:
- mediaType: "movie" | "book" | "music"
- title: string (exact real movie, book, or album title)
- creator: string (director, author, or musician/band)
- eyebrow: string (short 2-3 word uppercase vibe tag)
- synopsis: string (2 concise editorial sentences)
- matchReason: string (1 short sentence linking back to their specific seeds)
- aiMatchPercent: integer 88..98
- listHeading: string ("Starring" | "Key Tracks" | "Themes")
- listItems: string[] (3 concise items)
- classificationCode: string (e.g. "R", "PG-13", "LP", "NOVEL")
- cardAccentBg: string (rich muted dark hex color like "#5c4a38", "#2d4a53", "#6b332e", "#3c4b3f")
- contextActionLabel: string ("Watch Trailer" | "Listen Preview" | "Read Excerpt")
- statNumber: string (e.g. "8.2" or "11" or "312")
- statLabel: string (e.g. "IMDb" | "Tracks" | "Pages")`

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.75,
          },
        }),
      },
    )
    if (!res.ok) return null
    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
    }
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text
    if (!rawText) return null
    const parsed = JSON.parse(rawText) as CuratedPickInput[]
    if (!Array.isArray(parsed) || parsed.length < 3) return null
    return parsed.slice(0, 12)
  } catch {
    return null
  }
}

function rankLocalPool(
  seeds: SeedInput[],
  excluded: Set<string>,
): CuratedPickInput[] {
  const queryText =
    seeds.map((s) => `${s.title} ${s.creator ?? ""} ${s.mediaType}`).join(" ") ||
    "atmospheric sci-fi ambient literature cinema"
  const queryVec = deterministicFallbackEmbedding(queryText)

  const candidates = CURATED_CROSS_MEDIA_POOL.filter(
    (p) => !excluded.has(p.title.toLowerCase().trim()),
  )
  const pool = candidates.length >= 6 ? candidates : CURATED_CROSS_MEDIA_POOL

  return [...pool]
    .map((item) => {
      const vec = deterministicFallbackEmbedding(
        buildMediaEmbeddingText({
          title: item.title,
          creator: item.creator,
          mediaType: item.mediaType,
          vibeTags: item.listItems,
          moodSummary: item.synopsis,
        }),
      )
      const sim = cosineSimilarity(queryVec, vec)
      return {
        ...item,
        aiMatchPercent: Math.max(85, Math.min(97, Math.round(88 + sim * 10))),
        _sim: sim,
      }
    })
    .sort((a, b) => b._sim - a._sim)
    .slice(0, 9)
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      seeds?: SeedInput[]
      connectedPlatforms?: string[]
      excludeTitles?: string[]
      mode?: "cloud" | "local-fallback"
    }

    const seeds = body.seeds ?? []
    const connectedPlatforms = body.connectedPlatforms ?? []
    const excludeTitles = body.excludeTitles ?? []
    const mode = body.mode ?? "cloud"

    const excluded = new Set([
      ...seeds.map((s) => s.title.toLowerCase().trim()),
      ...excludeTitles.map((t) => t.toLowerCase().trim()),
    ])

    let geminiPicks: CuratedPickInput[] | null = null
    if (mode === "cloud") {
      geminiPicks = await generateWithGemini(seeds, connectedPlatforms, excludeTitles)
    }

    const source: "cloud-gemini" | "local-graph" = geminiPicks
      ? "cloud-gemini"
      : "local-graph"

    const rawPicks = geminiPicks
      ? geminiPicks.filter((p) => !excluded.has(p.title.toLowerCase().trim()))
      : rankLocalPool(seeds, excluded)

    const enriched = await enrichPicksBatch(rawPicks, connectedPlatforms)

    return NextResponse.json({
      source,
      generatedAt: Date.now(),
      items: enriched,
    })
  } catch {
    return NextResponse.json({ error: "Failed to curate For You feed" }, { status: 500 })
  }
}
