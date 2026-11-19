import { NextResponse } from "next/server"
import type { MediaType } from "@media-graph/shared"
import type { ForYouRecommendation } from "@/mock/forYouData"

const TMDB_IMG = "https://image.tmdb.org/t/p"

interface SeedInput {
  title: string
  creator?: string
  mediaType: MediaType
}

interface GeminiPick {
  mediaType: "movie" | "book" | "music"
  title: string
  creator: string
  eyebrow: string
  synopsis: string
  matchReason: string
  aiMatchPercent: number
  listHeading: string
  listItems: string[]
  classificationCode: string
  cardAccentBg: string
  contextActionLabel: string
  statNumber: string
  statLabel: string
}

const FALLBACK_PICKS: GeminiPick[] = [
  {
    mediaType: "movie",
    title: "Arrival",
    creator: "Denis Villeneuve",
    eyebrow: "LINGUISTIC SCI-FI",
    synopsis:
      "A linguist works with the military to communicate with alien lifeforms after twelve mysterious spacecraft appear around the world.",
    matchReason: "Bridges atmospheric sci-fi pacing with contemplative emotional depth",
    aiMatchPercent: 96,
    listHeading: "Key Themes",
    listItems: ["Non-linear Time", "Amy Adams", "Jóhann Jóhannsson"],
    classificationCode: "PG-13",
    cardAccentBg: "#5d6870",
    contextActionLabel: "Watch Trailer",
    statNumber: "8",
    statLabel: "Oscar Noms",
  },
  {
    mediaType: "movie",
    title: "In the Mood for Love",
    creator: "Wong Kar-wai",
    eyebrow: "NOCTURNAL CINEMA",
    synopsis:
      "Two neighbors in 1962 Hong Kong form an intimate bond after suspecting their spouses of extramarital activities.",
    matchReason: "Paired for lush color grading, longing, and hypnotic string motifs",
    aiMatchPercent: 94,
    listHeading: "Starring & Craft",
    listItems: ["Tony Leung", "Maggie Cheung", "Christopher Doyle"],
    classificationCode: "PG",
    cardAccentBg: "#7d2f2b",
    contextActionLabel: "Watch Scene",
    statNumber: "92%",
    statLabel: "Critics",
  },
  {
    mediaType: "movie",
    title: "Past Lives",
    creator: "Celine Song",
    eyebrow: "INTIMATE DRAMA",
    synopsis:
      "Nora and Hae Sung, two deeply connected childhood friends, are wrested apart after Nora's family emigrates from South Korea.",
    matchReason: "Quiet character study resonant with reflective indie soundtracks",
    aiMatchPercent: 93,
    listHeading: "Cast & Score",
    listItems: ["Greta Lee", "Teo Yoo", "Grizzly Bear"],
    classificationCode: "PG-13",
    cardAccentBg: "#445e66",
    contextActionLabel: "View Trailer",
    statNumber: "2",
    statLabel: "Oscar Noms",
  },
  {
    mediaType: "music",
    title: "In Rainbows",
    creator: "Radiohead",
    eyebrow: "ART ROCK • ALBUM",
    synopsis:
      "Warm analog textures, polyrhythmic percussion, and intimate falsetto songwriting that bridges nocturnal cinema and speculative fiction.",
    matchReason: "Analog warmth & intricate arrangements across genres",
    aiMatchPercent: 97,
    listHeading: "Key Tracks",
    listItems: ["Weird Fishes / Arpeggi", "Nude", "All I Need"],
    classificationCode: "LP",
    cardAccentBg: "#8a4b2a",
    contextActionLabel: "Listen Preview",
    statNumber: "10",
    statLabel: "Tracks",
  },
  {
    mediaType: "music",
    title: "Apollo: Atmospheres and Soundtracks",
    creator: "Brian Eno",
    eyebrow: "AMBIENT SCORE • LP",
    synopsis:
      "Weightless pedal steel and shimmering synth drones originally composed for lunar footage — ideal for deep late-night reading.",
    matchReason: "Essential ambient companion for sci-fi and architectural fiction",
    aiMatchPercent: 95,
    listHeading: "Key Tracks",
    listItems: ["An Ending (Ascent)", "Deep Blue Day", "Weightless"],
    classificationCode: "LP",
    cardAccentBg: "#2e4d5c",
    contextActionLabel: "Listen Preview",
    statNumber: "12",
    statLabel: "Tracks",
  },
  {
    mediaType: "music",
    title: "Untrue",
    creator: "Burial",
    eyebrow: "FUTURE GARAGE • LP",
    synopsis:
      "Rain-soaked London vinyl crackle, pitched vocal fragments, and sub-bass melancholy built for midnight city walks.",
    matchReason: "Nocturnal electronic texture matching neon-noir aesthetics",
    aiMatchPercent: 92,
    listHeading: "Key Tracks",
    listItems: ["Archangel", "Etched Headplate", "Shell of Light"],
    classificationCode: "LP",
    cardAccentBg: "#3d3f4d",
    contextActionLabel: "Listen Preview",
    statNumber: "13",
    statLabel: "Tracks",
  },
  {
    mediaType: "book",
    title: "Piranesi",
    creator: "Susanna Clarke",
    eyebrow: "SPECULATIVE FICTION",
    synopsis:
      "Inside an infinite House of statues and tides, a gentle explorer keeps meticulous journals until traces of another person emerge.",
    matchReason: "Labyrinthine stillness with haunting atmospheric worldbuilding",
    aiMatchPercent: 96,
    listHeading: "Atmosphere",
    listItems: ["Liminal Architecture", "Tidal Halls", "Mystery"],
    classificationCode: "NOVEL",
    cardAccentBg: "#4d594e",
    contextActionLabel: "Read Excerpt",
    statNumber: "245",
    statLabel: "Pages",
  },
  {
    mediaType: "book",
    title: "Norwegian Wood",
    creator: "Haruki Murakami",
    eyebrow: "LITERARY FICTION",
    synopsis:
      "Set in late-1960s Tokyo, Toru Watanabe looks back on youth, first love, and loss against a backdrop of classic vinyl records.",
    matchReason: "Music-infused nostalgia and bittersweet character memory",
    aiMatchPercent: 93,
    listHeading: "Themes",
    listItems: ["1960s Tokyo", "The Beatles", "Memory"],
    classificationCode: "NOVEL",
    cardAccentBg: "#6e3838",
    contextActionLabel: "Read Excerpt",
    statNumber: "296",
    statLabel: "Pages",
  },
  {
    mediaType: "book",
    title: "Neuromancer",
    creator: "William Gibson",
    eyebrow: "CYBERPUNK CLASSIC",
    synopsis:
      "A washed-up console cowboy is hired for one last run against a corporate orbital AI in a rain-slicked neon future.",
    matchReason: "Foundational cyberpunk blueprint for Blade Runner aesthetics",
    aiMatchPercent: 91,
    listHeading: "Elements",
    listItems: ["Chiba City", "Cyberspace", "Artificial Intelligence"],
    classificationCode: "SCI-FI",
    cardAccentBg: "#2c4a52",
    contextActionLabel: "Read Excerpt",
    statNumber: "271",
    statLabel: "Pages",
  },
]

function tmdbAuth(): { headers: Record<string, string>; qs: string } {
  const key = process.env.TMDB_API_KEY ?? ""
  if (!key) return { headers: {}, qs: "" }
  if (key.length > 40) {
    return { headers: { Authorization: `Bearer ${key}` }, qs: "" }
  }
  return { headers: {}, qs: `&api_key=${encodeURIComponent(key)}` }
}

function pickPlatformPill(mediaType: "movie" | "book" | "music", connected: string[]): string {
  const map: Record<string, { type: "movie" | "book" | "music"; label: string }> = {
    "apple-music": { type: "music", label: "Apple Music" },
    spotify: { type: "music", label: "Spotify" },
    "youtube-music": { type: "music", label: "YouTube Music" },
    tidal: { type: "music", label: "TIDAL" },
    netflix: { type: "movie", label: "Netflix" },
    mubi: { type: "movie", label: "MUBI" },
    letterboxd: { type: "movie", label: "Letterboxd" },
    "apple-tv": { type: "movie", label: "Apple TV+" },
    prime: { type: "movie", label: "Prime Video" },
    criterion: { type: "movie", label: "Criterion" },
    kindle: { type: "book", label: "Kindle" },
    goodreads: { type: "book", label: "Goodreads" },
    storygraph: { type: "book", label: "StoryGraph" },
    "apple-books": { type: "book", label: "Apple Books" },
  }
  for (const id of connected) {
    const match = map[id]
    if (match && match.type === mediaType) return match.label
  }
  if (mediaType === "movie") return "Letterboxd"
  if (mediaType === "music") return "Apple Music"
  return "Kindle"
}

async function generateWithGemini(
  seeds: SeedInput[],
  connectedPlatforms: string[],
): Promise<GeminiPick[] | null> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return null

  const seedSummary =
    seeds.length > 0
      ? seeds.map((s) => `${s.title} (${s.mediaType}${s.creator ? ` by ${s.creator}` : ""})`).join(", ")
      : "Blade Runner 2049 (movie), In Rainbows (music), Dune (book)"

  const prompt = `You are Media Graph's cross-media taste curator.
User's selected seeds: ${seedSummary}.
User's connected platforms: ${connectedPlatforms.join(", ") || "none specified"}.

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
            temperature: 0.7,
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
    const parsed = JSON.parse(rawText) as GeminiPick[]
    if (!Array.isArray(parsed) || parsed.length < 3) return null
    return parsed.slice(0, 12)
  } catch {
    return null
  }
}

async function enrichPick(
  pick: GeminiPick,
  idx: number,
  connectedPlatforms: string[],
): Promise<ForYouRecommendation> {
  const platformPill = pickPlatformPill(pick.mediaType, connectedPlatforms)
  let heroImage = "https://image.tmdb.org/t/p/w500/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg"
  let contextImage = heroImage
  let ratingScore = "8.4"
  let ratingLabel = "TMDB"
  let durationPill = pick.mediaType === "movie" ? "2h 10m" : pick.mediaType === "music" ? "Album" : "Novel"
  let creatorAvatar = "https://image.tmdb.org/t/p/w342/3qZ09UE7lN6AtorfXFRYpEtSY93.jpg"
  let creatorName = pick.creator

  if (pick.mediaType === "movie") {
    const { headers, qs } = tmdbAuth()
    if (headers.Authorization || qs) {
      try {
        const searchRes = await fetch(
          `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(pick.title)}&include_adult=false${qs}`,
          { headers, signal: AbortSignal.timeout(3500), next: { revalidate: 3600 } },
        )
        if (searchRes.ok) {
          const searchJson = (await searchRes.json()) as {
            results?: Array<{
              id: number
              poster_path?: string | null
              backdrop_path?: string | null
              vote_average?: number
              release_date?: string
            }>
          }
          const movie = searchJson.results?.[0]
          if (movie) {
            if (movie.poster_path) heroImage = `${TMDB_IMG}/w780${movie.poster_path}`
            if (movie.backdrop_path) contextImage = `${TMDB_IMG}/w1280${movie.backdrop_path}`
            else contextImage = heroImage
            if (movie.vote_average) ratingScore = movie.vote_average.toFixed(1)

            const detailRes = await fetch(
              `https://api.themoviedb.org/3/movie/${movie.id}?append_to_response=credits${qs}`,
              { headers, signal: AbortSignal.timeout(3000), next: { revalidate: 3600 } },
            ).catch(() => null)
            if (detailRes && detailRes.ok) {
              const detail = (await detailRes.json()) as {
                runtime?: number
                credits?: {
                  crew?: Array<{ job?: string; name?: string; profile_path?: string | null }>
                }
              }
              if (detail.runtime) durationPill = `${detail.runtime} min`
              const director = detail.credits?.crew?.find((c) => c.job === "Director")
              if (director?.name) creatorName = director.name
              if (director?.profile_path) creatorAvatar = `${TMDB_IMG}/w185${director.profile_path}`
            }
          }
        }
      } catch {
        // Retain fallback art
      }
    }
  } else if (pick.mediaType === "music") {
    ratingScore = "HI-RES"
    ratingLabel = "iTunes"
    try {
      const res = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(`${pick.title} ${pick.creator}`)}&media=music&entity=album&limit=3`,
        { signal: AbortSignal.timeout(3500), next: { revalidate: 3600 } },
      )
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{
            artworkUrl100?: string
            artistName?: string
            releaseDate?: string
            trackCount?: number
          }>
        }
        const album = data.results?.[0]
        if (album?.artworkUrl100) {
          heroImage = album.artworkUrl100.replace("100x100bb", "600x600bb")
          contextImage = heroImage
          creatorAvatar = album.artworkUrl100
        }
        if (album?.artistName) creatorName = album.artistName
        if (album?.releaseDate) {
          durationPill = `${album.trackCount ?? 10} tracks • ${album.releaseDate.slice(0, 4)}`
        }
      }
    } catch {
      // Retain fallback art
    }
  } else {
    ratingScore = "4.4"
    ratingLabel = "OpenLibrary"
    try {
      const res = await fetch(
        `https://openlibrary.org/search.json?title=${encodeURIComponent(pick.title)}&limit=3&fields=cover_i,author_name,first_publish_year,number_of_pages_median`,
        { signal: AbortSignal.timeout(3500), next: { revalidate: 86400 } },
      )
      if (res.ok) {
        const data = (await res.json()) as {
          docs?: Array<{
            cover_i?: number
            author_name?: string[]
            first_publish_year?: number
            number_of_pages_median?: number
          }>
        }
        const book = data.docs?.find((d) => typeof d.cover_i === "number") ?? data.docs?.[0]
        if (book?.cover_i) {
          heroImage = `https://covers.openlibrary.org/b/id/${book.cover_i}-L.jpg`
          contextImage = heroImage
          creatorAvatar = `https://covers.openlibrary.org/b/id/${book.cover_i}-M.jpg`
        }
        if (book?.author_name?.[0]) creatorName = book.author_name[0]
        if (book?.number_of_pages_median) {
          durationPill = `${book.number_of_pages_median} pages`
        } else if (book?.first_publish_year) {
          durationPill = `${book.first_publish_year}`
        }
      }
    } catch {
      // Retain fallback art
    }
  }

  return {
    id: `fy-${pick.mediaType}-${idx}-${pick.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    mediaType: pick.mediaType,
    eyebrow: pick.eyebrow,
    title: pick.title,
    synopsis: pick.synopsis,
    aiMatchPercent: Math.min(99, Math.max(82, Math.round(pick.aiMatchPercent || 92))),
    ratingScore,
    ratingLabel,
    classificationCode: pick.classificationCode || (pick.mediaType === "music" ? "LP" : "R"),
    durationPill,
    platformPill,
    contextActionLabel: pick.contextActionLabel || "Explore Node",
    heroImage,
    contextImage,
    cardAccentBg: pick.cardAccentBg || "#4a5568",
    listHeading: pick.listHeading || "Highlights",
    listItems: (pick.listItems ?? []).slice(0, 3),
    statNumber: pick.statNumber || "94%",
    statLabel: pick.statLabel || "Vibe Fit",
    creatorRole:
      pick.mediaType === "movie" ? "Director" : pick.mediaType === "music" ? "Artist" : "Author",
    creatorName,
    creatorAvatar,
    playLabel: pick.mediaType === "music" ? "Listen Soundtrack" : "Play Vibe Score",
    playDuration: "3:42",
    addButtonLabel:
      pick.mediaType === "movie"
        ? "Add to Watchlist"
        : pick.mediaType === "book"
          ? "Add to Reading List"
          : "Save to Vault",
    addedButtonLabel: "Saved to Vault",
    matchReason: pick.matchReason,
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      seeds?: SeedInput[]
      connectedPlatforms?: string[]
    }
    const seeds = body.seeds ?? []
    const connectedPlatforms = body.connectedPlatforms ?? []
    const seedTitles = new Set(seeds.map((s) => s.title.toLowerCase().trim()))

    const geminiPicks = await generateWithGemini(seeds, connectedPlatforms)
    const source: "gemini" | "fallback" = geminiPicks ? "gemini" : "fallback"

    const rawPicks = (
      geminiPicks ??
      FALLBACK_PICKS.filter((p) => !seedTitles.has(p.title.toLowerCase()))
    ).filter((p) => !seedTitles.has(p.title.toLowerCase()))

    const enriched = await Promise.all(
      rawPicks.slice(0, 9).map((pick, idx) => enrichPick(pick, idx, connectedPlatforms)),
    )

    return NextResponse.json({
      source,
      generatedAt: Date.now(),
      items: enriched,
    })
  } catch {
    return NextResponse.json({ error: "Failed to curate For You feed" }, { status: 500 })
  }
}
