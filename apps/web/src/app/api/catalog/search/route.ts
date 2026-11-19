import { NextResponse } from "next/server"
import type { MediaType } from "@media-graph/shared"

export type CatalogSearchCategory = "all" | "movie" | "tv" | "music" | "artist" | "book"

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
}

async function fetchTmdb(kind: "movie" | "tv", q: string, limit: number): Promise<CatalogSearchItem[]> {
  const token = process.env.TMDB_API_KEY
  if (!token) return []

  const url = q
    ? `https://api.themoviedb.org/3/search/${kind}?query=${encodeURIComponent(q)}&include_adult=false&language=en-US&page=1`
    : `https://api.themoviedb.org/3/trending/${kind}/week?language=en-US`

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
          subtitle: year ? `${kind === "tv" ? "TV Series" : "Film"} · ${year}` : kind === "tv" ? "TV Series" : "Film",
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

async function fetchItunes(
  kind: "music" | "artist",
  q: string,
  limit: number,
): Promise<CatalogSearchItem[]> {
  const term = q || (kind === "artist" ? "Radiohead" : "electronic ambient soundtrack")
  const entity = kind === "artist" ? "musicArtist" : "album"

  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=${entity}&limit=${limit}`,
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
      // Also fetch top album artwork for artists since musicArtist omits artworkUrl100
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

async function fetchBooks(q: string, limit: number): Promise<CatalogSearchItem[]> {
  const term = q || "dune sci fi"
  try {
    const res = await fetch(
      `https://openlibrary.org/search.json?q=${encodeURIComponent(term)}&limit=${limit + 4}`,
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

  if (category === "movie") {
    return NextResponse.json({ items: await fetchTmdb("movie", q, 12) })
  }
  if (category === "tv") {
    return NextResponse.json({ items: await fetchTmdb("tv", q, 12) })
  }
  if (category === "music") {
    return NextResponse.json({ items: await fetchItunes("music", q, 12) })
  }
  if (category === "artist") {
    return NextResponse.json({ items: await fetchItunes("artist", q, 10) })
  }
  if (category === "book") {
    return NextResponse.json({ items: await fetchBooks(q, 12) })
  }

  const [movies, tv, music, books] = await Promise.all([
    fetchTmdb("movie", q, 4),
    fetchTmdb("tv", q, 3),
    fetchItunes("music", q, 4),
    fetchBooks(q, 4),
  ])

  return NextResponse.json({
    items: [...movies, ...music, ...books, ...tv],
  })
}
