import { NextResponse } from "next/server"

export type ResolvedLinkResourceType =
  | "track"
  | "album"
  | "playlist"
  | "artist"
  | "video"
  | "page"

export type ResolveFailureReason =
  | "invalid_url"
  | "blocked_host"
  | "unsupported"
  | "unreachable"
  | "bot_blocked"
  | "no_metadata"
  | "not_found"

export interface ResolvedLinkTrack {
  title: string
  artist: string
  durationMs?: number
  previewUrl?: string
}

export interface ResolvedLink {
  resolved: boolean
  url: string
  siteName: string
  resourceType: ResolvedLinkResourceType
  title: string
  creator?: string
  description?: string
  image?: string
  tracks?: ResolvedLinkTrack[]
  mediaTypeHint?: "movie" | "book" | "music"
  slugHint?: string
  reason?: ResolveFailureReason
}

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"

function unresolved(url: string, reason: ResolveFailureReason): ResolvedLink {
  return { resolved: false, url, siteName: "", resourceType: "page", title: "", reason }
}

function isBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase()
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".lan") ||
    host === "::1"
  ) {
    return true
  }
  const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])]
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 169 && b === 254)
    ) {
      return true
    }
  }
  return false
}

function decodeEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\u00a0/g, " ")
    .trim()
}

async function fetchText(url: string, timeoutMs = 6000): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": BROWSER_UA, accept: "text/html,application/json" },
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs),
      next: { revalidate: 3600 },
    })
    if (!res.ok) return null
    const text = await res.text()
    return text.slice(0, 900_000)
  } catch {
    return null
  }
}

interface SpotifyOEmbed {
  title?: string
  thumbnail_url?: string
}

interface SpotifyEmbedEntity {
  name?: string
  coverArt?: { sources?: Array<{ url?: string }> }
  trackList?: Array<{
    title?: string
    subtitle?: string
    duration?: number
    audioPreview?: { url?: string }
  }>
  audioPreview?: { url?: string }
  duration?: number
}

async function fetchSpotifyEmbedEntity(
  kind: "playlist" | "album" | "track",
  id: string,
): Promise<SpotifyEmbedEntity | null> {
  const html = await fetchText(`https://open.spotify.com/embed/${kind}/${id}`)
  if (!html) return null
  const match = html.match(
    /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/,
  )
  if (!match) return null
  try {
    const data = JSON.parse(match[1]) as {
      props?: { pageProps?: { state?: { data?: { entity?: SpotifyEmbedEntity } } } }
    }
    return data.props?.pageProps?.state?.data?.entity ?? null
  } catch {
    return null
  }
}

function normalizeSpotifyTracks(entity: SpotifyEmbedEntity): ResolvedLinkTrack[] {
  return (entity.trackList ?? [])
    .filter((t) => t.title)
    .slice(0, 100)
    .map((t) => ({
      title: decodeEntities(t.title ?? ""),
      artist: decodeEntities(t.subtitle ?? "").replace(/\s*,\s*/g, ", "),
      durationMs: typeof t.duration === "number" ? t.duration : undefined,
      previewUrl: t.audioPreview?.url,
    }))
}

async function resolveSpotify(url: URL): Promise<ResolvedLink> {
  const segments = url.pathname.split("/").filter(Boolean)
  const kindIdx = segments.findIndex((s) =>
    ["track", "album", "playlist", "artist"].includes(s),
  )
  if (kindIdx === -1 || !segments[kindIdx + 1]) {
    return unresolved(url.toString(), "unsupported")
  }
  const kind = segments[kindIdx] as "track" | "album" | "playlist" | "artist"
  const id = segments[kindIdx + 1]

  const oembedText = await fetchText(
    `https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/${kind}/${id}`)}`,
  )
  let oembed: SpotifyOEmbed = {}
  if (oembedText) {
    try {
      oembed = JSON.parse(oembedText) as SpotifyOEmbed
    } catch {}
  }

  const base: ResolvedLink = {
    resolved: Boolean(oembed.title),
    url: url.toString(),
    siteName: "Spotify",
    resourceType: kind,
    title: decodeEntities(oembed.title ?? ""),
    image: oembed.thumbnail_url,
    mediaTypeHint: "music",
  }
  if (!base.resolved) {
    return unresolved(url.toString(), oembedText ? "not_found" : "unreachable")
  }

  if (kind === "playlist" || kind === "album") {
    const entity = await fetchSpotifyEmbedEntity(kind, id)
    if (entity) {
      const tracks = normalizeSpotifyTracks(entity)
      if (tracks.length > 0) {
        base.tracks = tracks
        base.description = `${tracks.length} tracks from Spotify`
      }
      const cover = entity.coverArt?.sources?.find((s) => s.url)?.url
      if (cover) base.image = cover
      if (!base.title && entity.name) base.title = entity.name
    }
  }

  if (kind === "track") {
    const entity = await fetchSpotifyEmbedEntity("track", id)
    if (entity) {
      base.tracks = [
        {
          title: base.title,
          artist: "",
          durationMs: typeof entity.duration === "number" ? entity.duration : undefined,
          previewUrl: entity.audioPreview?.url,
        },
      ]
    }
  }

  return base
}

async function resolveYouTube(url: URL): Promise<ResolvedLink> {
  const oembedText = await fetchText(
    `https://www.youtube.com/oembed?url=${encodeURIComponent(url.toString())}&format=json`,
  )
  if (!oembedText) return unresolved(url.toString(), "unreachable")
  try {
    const oembed = JSON.parse(oembedText) as {
      title?: string
      author_name?: string
      thumbnail_url?: string
    }
    if (!oembed.title) return unresolved(url.toString(), "not_found")
    return {
      resolved: true,
      url: url.toString(),
      siteName: url.hostname.includes("music.youtube") ? "YouTube Music" : "YouTube",
      resourceType: "video",
      title: decodeEntities(oembed.title),
      creator: oembed.author_name ? decodeEntities(oembed.author_name) : undefined,
      image: oembed.thumbnail_url,
    }
  } catch {
    return unresolved(url.toString(), "no_metadata")
  }
}

interface ItunesLookupRow {
  collectionName?: string
  trackName?: string
  artistName?: string
  artworkUrl100?: string
  trackTimeMillis?: number
  previewUrl?: string
}

async function resolveAppleMusic(url: URL): Promise<ResolvedLink> {
  const segments = url.pathname.split("/").filter(Boolean)
  const idMatch = (segments[segments.length - 1] ?? "").match(/(\d{5,})/)
  if (!idMatch) return unresolved(url.toString(), "unsupported")
  const isSong = segments.includes("song")
  const lookup = await fetchText(
    `https://itunes.apple.com/lookup?id=${idMatch[1]}${isSong ? "" : "&entity=song"}`,
  )
  if (!lookup) return unresolved(url.toString(), "unreachable")
  let rows: ItunesLookupRow[]
  try {
    rows = (JSON.parse(lookup) as { results?: ItunesLookupRow[] }).results ?? []
  } catch {
    return unresolved(url.toString(), "no_metadata")
  }
  if (rows.length === 0) return unresolved(url.toString(), "not_found")

  const upgradeArt = (u?: string) => u?.replace("100x100bb", "600x600bb")

  if (isSong) {
    const t = rows[0]
    if (!t.trackName) return unresolved(url.toString(), "not_found")
    return {
      resolved: true,
      url: url.toString(),
      siteName: "Apple Music",
      resourceType: "track",
      title: t.trackName,
      creator: t.artistName,
      image: upgradeArt(t.artworkUrl100),
      mediaTypeHint: "music",
      tracks: [
        {
          title: t.trackName,
          artist: t.artistName ?? "",
          durationMs: t.trackTimeMillis,
          previewUrl: t.previewUrl,
        },
      ],
    }
  }

  const collection = rows[0]
  const songRows = rows.slice(1).filter((r) => r.trackName)
  const title = collection.collectionName ?? songRows[0]?.collectionName
  if (!title) return unresolved(url.toString(), "not_found")
  const tracks = songRows.map((r) => ({
    title: r.trackName ?? "",
    artist: r.artistName ?? "",
    durationMs: r.trackTimeMillis,
    previewUrl: r.previewUrl,
  }))
  return {
    resolved: true,
    url: url.toString(),
    siteName: "Apple Music",
    resourceType: tracks.length > 0 ? "album" : "page",
    title,
    creator: collection.artistName ?? songRows[0]?.artistName,
    image: upgradeArt(collection.artworkUrl100 ?? songRows[0]?.artworkUrl100),
    description: tracks.length > 0 ? `${tracks.length} tracks from Apple Music` : undefined,
    tracks: tracks.length > 0 ? tracks : undefined,
    mediaTypeHint: "music",
  }
}

async function resolveImdb(url: URL): Promise<ResolvedLink> {
  const match = url.pathname.match(/\/title\/(tt\d+)/)
  if (!match) return unresolved(url.toString(), "unsupported")
  const id = match[1]
  const text = await fetchText(`https://v2.sg.media-imdb.com/suggestion/${id[0]}/${id}.json`)
  if (!text) return unresolved(url.toString(), "unreachable")
  try {
    const data = JSON.parse(text) as {
      d?: Array<{ id?: string; l?: string; y?: number; s?: string; i?: { imageUrl?: string } }>
    }
    const hit = data.d?.find((r) => r.id === id) ?? data.d?.[0]
    if (!hit?.l) return unresolved(url.toString(), "not_found")
    return {
      resolved: true,
      url: url.toString(),
      siteName: "IMDb",
      resourceType: "page",
      title: hit.y ? `${hit.l} (${hit.y})` : hit.l,
      creator: hit.s,
      image: hit.i?.imageUrl,
      mediaTypeHint: "movie",
    }
  } catch {
    return unresolved(url.toString(), "no_metadata")
  }
}

async function resolveSoundCloud(url: URL): Promise<ResolvedLink> {
  const text = await fetchText(
    `https://soundcloud.com/oembed?url=${encodeURIComponent(url.toString())}&format=json`,
  )
  if (!text) return unresolved(url.toString(), "unreachable")
  try {
    const oembed = JSON.parse(text) as {
      title?: string
      author_name?: string
      thumbnail_url?: string
      description?: string
    }
    if (!oembed.title) return unresolved(url.toString(), "no_metadata")
    return {
      resolved: true,
      url: url.toString(),
      siteName: "SoundCloud",
      resourceType: "track",
      title: decodeEntities(oembed.title),
      creator: oembed.author_name ? decodeEntities(oembed.author_name) : undefined,
      image: oembed.thumbnail_url,
      description: oembed.description,
      mediaTypeHint: "music",
    }
  } catch {
    return unresolved(url.toString(), "no_metadata")
  }
}

const HOST_MEDIA_HINTS: Array<[RegExp, "movie" | "book" | "music"]> = [
  [/goodreads\.|openlibrary\.|storygraph\.|worldcat\.|books\.google\./, "book"],
  [/letterboxd\.|themoviedb\.|netflix\.|hulu\.|primevideo\.|justwatch\./, "movie"],
  [/tidal\.|deezer\.|bandcamp\.|last\.fm\./, "music"],
]

function readLdName(value: unknown): string | undefined {
  if (!value) return undefined
  if (typeof value === "string") return value
  if (Array.isArray(value)) {
    return value.map(readLdName).filter(Boolean).join(", ") || undefined
  }
  if (typeof value === "object" && "name" in (value as Record<string, unknown>)) {
    const name = (value as Record<string, unknown>).name
    return typeof name === "string" ? name : undefined
  }
  return undefined
}

function extractJsonLdHint(html: string): {
  creator?: string
  mediaTypeHint?: "movie" | "book" | "music"
} {
  const blocks = html.match(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )
  if (!blocks) return {}
  for (const block of blocks) {
    const inner = block
      .replace(/<\/?script[^>]*>/gi, "")
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/<!\[CDATA\[|\/\/\]\]>/g, "")
      .trim()
    try {
      const parsed = JSON.parse(inner) as unknown
      const queue: Array<Record<string, unknown>> = Array.isArray(parsed)
        ? (parsed as Array<Record<string, unknown>>)
        : [parsed as Record<string, unknown>]
      while (queue.length > 0) {
        const node = queue.shift()
        if (!node || typeof node !== "object") continue
        if (Array.isArray(node["@graph"])) {
          queue.push(...(node["@graph"] as Array<Record<string, unknown>>))
        }
        const type = String(node["@type"] ?? "")
        if (/Book/i.test(type)) {
          return { creator: readLdName(node.author), mediaTypeHint: "book" }
        }
        if (/Movie/i.test(type)) {
          return {
            creator: readLdName(node.director) ?? readLdName(node.author),
            mediaTypeHint: "movie",
          }
        }
        if (/Music(Recording|Album|Group|Playlist)/i.test(type)) {
          return {
            creator: readLdName(node.byArtist) ?? readLdName(node.author),
            mediaTypeHint: "music",
          }
        }
      }
    } catch {}
  }
  return {}
}

function deriveSlugHint(url: URL): string | undefined {
  const structural = new Set([
    "book", "books", "title", "film", "movie", "watch", "show", "album",
    "track", "playlist", "artist", "dp", "wiki", "video", "videos", "item",
    "page", "user", "profile", "channel",
  ])
  const segments = url.pathname.split("/").filter(Boolean)
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    let segment = segments[i]
    if (/^tt\d+$/i.test(segment) || /^\d+$/.test(segment)) continue
    if (!/[-_.+]/.test(segment) && /\d/.test(segment) && segment.length > 8) continue
    segment = segment.replace(/^\d+[._-]/, "")
    const words = decodeURIComponent(segment)
      .replace(/\.(html?|php|aspx?)$/i, "")
      .replace(/[-_+.]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
    if (structural.has(words.toLowerCase())) continue
    if ((words.match(/[a-zA-Z]/g) ?? []).length >= 3) return words
  }
  return undefined
}

function readMeta(html: string, key: string): string | undefined {
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']*)["']`,
      "i",
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${key}["']`,
      "i",
    ),
  ]
  for (const pattern of patterns) {
    const match = html.match(pattern)
    if (match?.[1]) return decodeEntities(match[1])
  }
  return undefined
}

const AMAZON_CATEGORY_HINTS: Record<string, "movie" | "book" | "music"> = {
  books: "book",
  "kindle store": "book",
  "movies & tv": "movie",
  "movie & tv": "movie",
  music: "music",
  "cd & vinyl": "music",
  "digital music": "music",
}

async function resolveAmazon(url: URL): Promise<ResolvedLink> {
  const html = await fetchText(url.toString())
  if (!html) return unresolved(url.toString(), "unreachable")
  const rawTitle =
    readMeta(html, "og:title") ??
    (html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]
      ? decodeEntities(html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "")
      : undefined)
  if (!rawTitle) return unresolved(url.toString(), "no_metadata")
  if (BOT_WALL_TITLE.test(rawTitle) || /^amazon\.[a-z.]+$/i.test(rawTitle)) {
    return unresolved(url.toString(), "bot_blocked")
  }

  let parts = rawTitle.replace(/^amazon\.[a-z.]+\s*:\s*/i, "").split(/\s*:\s*/)
  let mediaTypeHint: "movie" | "book" | "music" | undefined
  const last = parts[parts.length - 1]?.toLowerCase() ?? ""
  if (AMAZON_CATEGORY_HINTS[last]) {
    mediaTypeHint = AMAZON_CATEGORY_HINTS[last]
    parts = parts.slice(0, -1)
  }
  const isbnIdx = parts.findIndex((p) => /^\d{9}[\dXx]$|^\d{13}$/.test(p))
  const titleParts = isbnIdx > 0 ? parts.slice(0, isbnIdx) : parts.slice(0, 1)
  const creatorParts = isbnIdx > 0 ? parts.slice(isbnIdx + 1) : []
  const title = titleParts.join(": ").trim()
  if (!title) return unresolved(url.toString(), "no_metadata")

  return {
    resolved: true,
    url: url.toString(),
    siteName: "Amazon",
    resourceType: "page",
    title,
    creator: creatorParts.join(", ") || readMeta(html, "author"),
    image: readMeta(html, "og:image"),
    mediaTypeHint,
  }
}

const BOT_WALL_TITLE =
  /human verification|captcha|are you a robot|access denied|just a moment|attention required|verify you are|request blocked|unusual traffic|robot check/i

async function resolveOpenLibrary(url: URL): Promise<ResolvedLink> {
  const match = url.pathname.match(/\/books\/(OL\d+M)/)
  if (!match) return unresolved(url.toString(), "unsupported")
  const text = await fetchText(
    `https://openlibrary.org/api/books?bibkeys=OLID:${match[1]}&format=json&jscmd=data`,
  )
  if (!text) return unresolved(url.toString(), "unreachable")
  try {
    const data = JSON.parse(text) as Record<
      string,
      {
        title?: string
        subtitle?: string
        authors?: Array<{ name?: string }>
        cover?: { large?: string; medium?: string }
      }
    >
    const entry = data[`OLID:${match[1]}`]
    if (!entry?.title) return unresolved(url.toString(), "not_found")
    return {
      resolved: true,
      url: url.toString(),
      siteName: "Open Library",
      resourceType: "page",
      title: entry.subtitle ? `${entry.title}: ${entry.subtitle}` : entry.title,
      creator: entry.authors?.map((a) => a.name).filter(Boolean).join(", ") || undefined,
      image: entry.cover?.large ?? entry.cover?.medium,
      mediaTypeHint: "book",
    }
  } catch {
    return unresolved(url.toString(), "no_metadata")
  }
}

async function resolveGenericPage(url: URL): Promise<ResolvedLink> {
  const html = await fetchText(url.toString())
  if (!html) return unresolved(url.toString(), "unreachable")

  const titleTag = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1]
  const title =
    readMeta(html, "og:title") ??
    readMeta(html, "twitter:title") ??
    (titleTag ? decodeEntities(titleTag) : undefined)
  if (!title) return unresolved(url.toString(), "no_metadata")
  if (BOT_WALL_TITLE.test(title)) return unresolved(url.toString(), "bot_blocked")

  let image = readMeta(html, "og:image") ?? readMeta(html, "twitter:image")
  if (image) {
    try {
      image = new URL(image, url).toString()
    } catch {
      image = undefined
    }
  }

  const ld = extractJsonLdHint(html)
  const hostHint = HOST_MEDIA_HINTS.find(([pattern]) => pattern.test(url.hostname))?.[1]

  return {
    resolved: true,
    url: url.toString(),
    siteName:
      readMeta(html, "og:site_name") ??
      url.hostname.replace(/^www\./, ""),
    resourceType: "page",
    title,
    creator:
      ld.creator ?? readMeta(html, "author") ?? readMeta(html, "article:author"),
    description:
      readMeta(html, "og:description") ?? readMeta(html, "description"),
    image,
    mediaTypeHint: ld.mediaTypeHint ?? hostHint,
  }
}

/**
 * Keyless link resolution for Smart Capture: Spotify (oEmbed + public embed data,
 * including playlist track lists with 30s previews), Apple Music (iTunes lookup,
 * including album track lists with previews), YouTube and SoundCloud oEmbed,
 * IMDb title lookup, Open Library API, Amazon product titles, and OpenGraph +
 * JSON-LD scraping for any other page. Never throws; failures carry a
 * machine-readable `reason` so clients can tell the user what went wrong.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const raw = (searchParams.get("url") || "").trim()
  if (!raw) {
    return NextResponse.json(unresolved("", "invalid_url"), { status: 400 })
  }

  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return NextResponse.json(unresolved(raw, "invalid_url"), { status: 400 })
  }
  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    url.username ||
    url.password ||
    isBlockedHost(url.hostname)
  ) {
    return NextResponse.json(unresolved(raw, "blocked_host"), { status: 400 })
  }

  const SLUG_FALLBACK_REASONS = new Set([
    "unreachable",
    "bot_blocked",
    "no_metadata",
    "not_found",
  ])
  const respond = (result: ResolvedLink) => {
    if (!result.resolved && SLUG_FALLBACK_REASONS.has(result.reason ?? "")) {
      result.slugHint = deriveSlugHint(url)
    }
    return NextResponse.json(result)
  }

  try {
    const host = url.hostname.toLowerCase()
    if (host === "open.spotify.com" || host === "spotify.link") {
      return respond(await resolveSpotify(url))
    }
    if (host === "music.apple.com") {
      return respond(await resolveAppleMusic(url))
    }
    if (host === "soundcloud.com" || host.endsWith(".soundcloud.com")) {
      return respond(await resolveSoundCloud(url))
    }
    if (host === "openlibrary.org" || host.endsWith(".openlibrary.org")) {
      const book = await resolveOpenLibrary(url)
      if (book.resolved) return respond(book)
    }
    if (/(^|\.)amazon\.[a-z.]+$/.test(host)) {
      const product = await resolveAmazon(url)
      if (product.resolved) return respond(product)
    }
    if (host === "imdb.com" || host.endsWith(".imdb.com")) {
      const imdb = await resolveImdb(url)
      if (imdb.resolved) return respond(imdb)
    }
    if (
      host === "youtube.com" ||
      host.endsWith(".youtube.com") ||
      host === "youtu.be"
    ) {
      const video = await resolveYouTube(url)
      if (video.resolved) return respond(video)
    }
    return respond(await resolveGenericPage(url))
  } catch {
    return respond(unresolved(url.toString(), "unreachable"))
  }
}
