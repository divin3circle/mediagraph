import { NextResponse } from "next/server"
import type { MediaType } from "@media-graph/shared"

export type CatalogSearchCategory = "all" | "movie" | "tv" | "music" | "artist" | "book" | "track"

export interface CatalogSearchItem {
  id: string
  canonicalId: string
  title: string
  subtitle: string
  mediaType: MediaType
  badge: string
  image: string
  overview?: string
  year?: string
  spawnedFrom?: string
  previewUrl?: string
  durationMs?: number
}

async function fetchTmdb(
  kind: "movie" | "tv",
  q: string,
  limit: number,
  page = 1,
): Promise<CatalogSearchItem[]> {
  const token = process.env.TMDB_API_KEY
  if (!token) return []

  const url = q
    ? `https://api.themoviedb.org/3/search/${kind}?query=${encodeURIComponent(q)}&include_adult=false&language=en-US&page=${page}`
    : `https://api.themoviedb.org/3/trending/${kind}/week?language=en-US&page=${page}`

  try {
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        accept: "application/json",
      },
      next: { revalidate: 3600 },
    })
    if (!res.ok) return []
    const data = (await res.json()) as {
      results?: Array<{
        id: number
        title?: string
        name?: string
        poster_path?: string
        release_date?: string
        first_air_date?: string
        overview?: string
      }>
    }
    return (data.results ?? [])
      .filter((r) => Boolean(r.poster_path))
      .slice(0, limit)
      .map((r) => {
        const title = r.title || r.name || "Untitled"
        const date = r.release_date || r.first_air_date || ""
        const year = date ? date.slice(0, 4) : undefined
        return {
          id: `tmdb-${kind}-${r.id}`,
          canonicalId: `tmdb:${kind}:${r.id}`,
          title,
          subtitle: year
            ? `${kind === "tv" ? "TV Series" : "Film"} · ${year}`
            : kind === "tv"
              ? "TV Series"
              : "Film",
          mediaType: "movie" as MediaType,
          badge: kind === "tv" ? "TV SHOW" : "MOVIE",
          image: `https://image.tmdb.org/t/p/w500${r.poster_path}`,
          overview: r.overview,
          year,
        }
      })
  } catch {
    return []
  }
}

async function fetchTmdbRecommendations(
  kind: "movie" | "tv",
  tmdbId: string,
  parentTitle: string,
): Promise<CatalogSearchItem[]> {
  const token = process.env.TMDB_API_KEY
  if (!token) return []
  try {
    const res = await fetch(
      `https://api.themoviedb.org/3/${kind}/${encodeURIComponent(tmdbId)}/recommendations?language=en-US&page=1`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          accept: "application/json",
        },
        next: { revalidate: 3600 },
      },
    )
    if (!res.ok) return []
    const data = (await res.json()) as {
      results?: Array<{
        id: number
        title?: string
        name?: string
        poster_path?: string
        release_date?: string
        first_air_date?: string
        overview?: string
      }>
    }
    return (data.results ?? [])
      .filter((r) => Boolean(r.poster_path))
      .slice(0, 2)
      .map((r) => {
        const title = r.title || r.name || "Untitled"
        const date = r.release_date || r.first_air_date || ""
        const year = date ? date.slice(0, 4) : undefined
        return {
          id: `tmdb-${kind}-${r.id}`,
          canonicalId: `tmdb:${kind}:${r.id}`,
          title,
          subtitle: year
            ? `${kind === "tv" ? "TV Series" : "Film"} · ${year}`
            : kind === "tv"
              ? "TV Series"
              : "Film",
          mediaType: "movie" as MediaType,
          badge: kind === "tv" ? "TV SHOW" : "MOVIE",
          image: `https://image.tmdb.org/t/p/w500${r.poster_path}`,
          overview: r.overview,
          year,
          spawnedFrom: parentTitle,
        }
      })
  } catch {
    return []
  }
}

async function fetchItunes(
  kind: "music" | "artist",
  q: string,
  limit: number,
  page = 1,
): Promise<CatalogSearchItem[]> {
  const defaultTerms = [
    "electronic ambient soundtrack",
    "indie dream pop",
    "modern jazz synth",
    "post rock instrumental",
  ]
  const term = q || (kind === "artist" ? "Radiohead" : defaultTerms[(page - 1) % defaultTerms.length])
  const entity = kind === "artist" ? "musicArtist" : "album"
  const offset = Math.max(0, (page - 1) * limit)

  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=${entity}&limit=${limit}&offset=${offset}`,
      { next: { revalidate: 3600 } },
    )
    if (!res.ok) return []
    const data = (await res.json()) as {
      results?: Array<{
        artistId?: number
        collectionId?: number
        artistName?: string
        collectionName?: string
        artworkUrl100?: string
        primaryGenreName?: string
        releaseDate?: string
      }>
    }

    if (kind === "artist") {
      const artists = (data.results ?? []).slice(0, limit)
      const enriched = await Promise.all(
        artists.map(async (art) => {
          const name = art.artistName || "Artist"
          let image = ""
          try {
            const albRes = await fetch(
              `https://itunes.apple.com/search?term=${encodeURIComponent(name)}&media=music&entity=album&limit=1`,
              { next: { revalidate: 86400 } },
            )
            if (albRes.ok) {
              const albData = (await albRes.json()) as {
                results?: Array<{ artworkUrl100?: string }>
              }
              const rawArt = albData.results?.[0]?.artworkUrl100
              if (rawArt) image = rawArt.replace("100x100bb", "600x600bb")
            }
          } catch {}
          return {
            id: `itunes-artist-${art.artistId || name}`,
            canonicalId: `itunes:artist:${art.artistId || name.toLowerCase()}`,
            title: name,
            subtitle: art.primaryGenreName || "Music Artist",
            mediaType: "music" as MediaType,
            badge: "ARTIST",
            image: image || "https://kedhar-components.pages.dev/easel-showcase-template/b6.webp",
          }
        }),
      )
      return enriched
    }

    return (data.results ?? [])
      .filter((r) => Boolean(r.artworkUrl100))
      .slice(0, limit)
      .map((r) => {
        const year = r.releaseDate ? r.releaseDate.slice(0, 4) : undefined
        return {
          id: `itunes-album-${r.collectionId || r.collectionName}`,
          canonicalId: `itunes:${r.collectionId || r.collectionName}`,
          title: r.collectionName || "Album",
          subtitle: r.artistName || "Artist",
          mediaType: "music" as MediaType,
          badge: "MUSIC",
          image: r.artworkUrl100!.replace("100x100bb", "600x600bb"),
          year,
        }
      })
  } catch {
    return []
  }
}

async function fetchItunesTracks(
  q: string,
  limit: number,
  page = 1,
): Promise<CatalogSearchItem[]> {
  if (!q) return []
  const offset = Math.max(0, (page - 1) * limit)

  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=${limit}&offset=${offset}`,
      { next: { revalidate: 3600 } },
    )
    if (!res.ok) return []
    const data = (await res.json()) as {
      results?: Array<{
        trackId?: number
        trackName?: string
        artistName?: string
        artworkUrl100?: string
        trackTimeMillis?: number
        previewUrl?: string
      }>
    }

    return (data.results ?? [])
      .filter((r) => Boolean(r.trackId && r.artworkUrl100))
      .slice(0, limit)
      .map((r) => ({
        id: `itunes-track:${r.trackId}`,
        canonicalId: `itunes-track:${r.trackId}`,
        title: r.trackName || "Track",
        subtitle: r.artistName || "Artist",
        mediaType: "music" as MediaType,
        badge: "TRACK",
        image: r.artworkUrl100!.replace("100x100bb", "600x600bb"),
        previewUrl: r.previewUrl,
        durationMs: r.trackTimeMillis,
      }))
  } catch {
    return []
  }
}

async function fetchBooks(q: string, limit: number, page = 1): Promise<CatalogSearchItem[]> {
  const term = q || "science fiction literature"
  try {
    const res = await fetch(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(term)}&limit=${limit + 4}&page=${page}`,
      { next: { revalidate: 3600 } },
    )
    if (!res.ok) return []
    const data = (await res.json()) as {
      docs?: Array<{
        key?: string
        title?: string
        author_name?: string[]
        cover_i?: number
        first_publish_year?: number
      }>
    }
    return (data.docs ?? [])
      .filter((d) => Boolean(d.cover_i && d.title))
      .slice(0, limit)
      .map((d) => ({
        id: `ol-${d.key || d.title}`,
        canonicalId: `openlibrary:${d.key || d.title}`,
        title: d.title!,
        subtitle: d.author_name?.[0] || "Author",
        mediaType: "book" as MediaType,
        badge: "BOOK",
        image: `https://covers.openlibrary.org/b/id/${d.cover_i}-L.jpg`,
        year: d.first_publish_year ? String(d.first_publish_year) : undefined,
      }))
  } catch {
    return []
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const q = (searchParams.get("q") || "").trim()
  const category = (searchParams.get("category") || "all") as CatalogSearchCategory
  const page = Math.max(1, Number(searchParams.get("page") || "1") || 1)
  const relatedCanonical = searchParams.get("relatedCanonical") || ""
  const relatedTitle = searchParams.get("relatedTitle") || ""
  const includeTracks = searchParams.get("includeTracks") === "1"

  // Dynamic taste-graph spawns when user picks an item
  if (relatedTitle) {
    const tmdbMatch = relatedCanonical.match(/^tmdb:(movie|tv):(\d+)$/)
    if (tmdbMatch) {
      const recs = await fetchTmdbRecommendations(
        tmdbMatch[1] as "movie" | "tv",
        tmdbMatch[2],
        relatedTitle,
      )
      if (recs.length > 0) return NextResponse.json({ items: recs })
    }
    const [bookSpawns, musicSpawns] = await Promise.all([
      fetchBooks(relatedTitle, 1, 1),
      fetchItunes("music", relatedTitle, 1, 1),
    ])
    const spawns = [...bookSpawns, ...musicSpawns].map((s) => ({
      ...s,
      spawnedFrom: relatedTitle,
    }))
    return NextResponse.json({ items: spawns.slice(0, 2) })
  }

  if (category === "movie") {
    return NextResponse.json({ items: await fetchTmdb("movie", q, 8, page) })
  }
  if (category === "tv") {
    return NextResponse.json({ items: await fetchTmdb("tv", q, 8, page) })
  }
  if (category === "music") {
    return NextResponse.json({ items: await fetchItunes("music", q, 8, page) })
  }
  if (category === "artist") {
    return NextResponse.json({ items: await fetchItunes("artist", q, 8, page) })
  }
  if (category === "book") {
    return NextResponse.json({ items: await fetchBooks(q, 8, page) })
  }
  if (category === "track") {
    return NextResponse.json({ items: await fetchItunesTracks(q, 8, page) })
  }

  const [movies, tv, music, books] = await Promise.all([
    fetchTmdb("movie", q, 2, page),
    fetchTmdb("tv", q, 2, page),
    includeTracks ? fetchItunesTracks(q, 2, page) : fetchItunes("music", q, 2, page),
    fetchBooks(q, 2, page),
  ])

  return NextResponse.json({
    items: [...movies, ...music, ...books, ...tv],
  })
}
