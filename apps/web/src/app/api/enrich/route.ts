import { NextResponse } from "next/server"

const IMG_BASE = "https://kedhar-components.pages.dev/easel-showcase-template/"
const FALLBACK_COVERS = {
  book: IMG_BASE + "a1.webp",
  music: IMG_BASE + "a6.webp",
  movie: IMG_BASE + "b4.webp",
}

/**
 * Server-side canonical metadata & cover art enrichment endpoint.
 * Uses free keyless APIs (OpenLibrary for Books, iTunes Search for Music) + optional TMDB for Movies.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const title = (searchParams.get("title") || "").trim()
  const mediaType = (searchParams.get("mediaType") || "movie") as "movie" | "book" | "music"

  if (!title) {
    return NextResponse.json({
      canonicalId: `${mediaType}:unknown`,
      coverUrl: FALLBACK_COVERS[mediaType] || FALLBACK_COVERS.movie,
    })
  }

  try {
    if (mediaType === "book") {
      const res = await fetch(
        `https://openlibrary.org/search.json?title=${encodeURIComponent(title)}&limit=1`,
        { next: { revalidate: 86400 } },
      )
      if (res.ok) {
        const data = (await res.json()) as {
          docs?: Array<{ cover_i?: number; key?: string; author_name?: string[]; first_publish_year?: number }>
        }
        const doc = data.docs?.[0]
        if (doc?.cover_i) {
          return NextResponse.json({
            canonicalId: `openlibrary:${doc.key || title.toLowerCase().replace(/\s+/g, "-")}`,
            coverUrl: `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`,
            creator: doc.author_name?.[0],
            releaseYear: doc.first_publish_year ? String(doc.first_publish_year) : undefined,
          })
        }
      }
    }

    if (mediaType === "music") {
      const res = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(title)}&media=music&limit=1`,
        { next: { revalidate: 86400 } },
      )
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{
            collectionId?: number
            trackId?: number
            artworkUrl100?: string
            artistName?: string
            releaseDate?: string
          }>
        }
        const hit = data.results?.[0]
        if (hit?.artworkUrl100) {
          return NextResponse.json({
            canonicalId: `itunes:${hit.collectionId || hit.trackId || title.toLowerCase()}`,
            coverUrl: hit.artworkUrl100.replace("100x100bb", "600x600bb"),
            creator: hit.artistName,
            releaseYear: hit.releaseDate ? hit.releaseDate.slice(0, 4) : undefined,
          })
        }
      }
    }

    if (mediaType === "movie" && process.env.TMDB_API_KEY) {
      const res = await fetch(
        `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(title)}&include_adult=false&language=en-US&page=1`,
        {
          headers: {
            Authorization: `Bearer ${process.env.TMDB_API_KEY}`,
            accept: "application/json",
          },
          next: { revalidate: 86400 },
        },
      )
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{
            id: number
            title?: string
            overview?: string
            poster_path?: string
            release_date?: string
          }>
        }
        const hit = data.results?.[0]
        if (hit?.poster_path) {
          return NextResponse.json({
            canonicalId: `tmdb:movie:${hit.id}`,
            title: hit.title,
            overview: hit.overview,
            coverUrl: `https://image.tmdb.org/t/p/w500${hit.poster_path}`,
            releaseYear: hit.release_date ? hit.release_date.slice(0, 4) : undefined,
          })
        }
      }
    }
  } catch {
    // Fall back to curated gallery cover art when offline or blocked
  }

  return NextResponse.json({
    canonicalId: `${mediaType}:${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
    coverUrl: FALLBACK_COVERS[mediaType] || FALLBACK_COVERS.movie,
  })
}
