export interface ItunesSongHit {
  trackName?: string
  artistName?: string
  artworkUrl100?: string
  trackTimeMillis?: number
  previewUrl?: string
}

const MAX_ENTRIES = 300
const inflight = new Map<string, Promise<ItunesSongHit[]>>()

function normalizeTerm(term: string): string {
  return term.toLowerCase().replace(/\s+/g, " ").trim()
}

function evictIfNeeded(): void {
  while (inflight.size > MAX_ENTRIES) {
    const oldest = inflight.keys().next().value
    if (oldest === undefined) break
    inflight.delete(oldest)
  }
}

/**
 * Memoized iTunes song search. Repeated lookups of the same term (soundtrack
 * resolution, preview playback) hit the in-session cache instead of Apple.
 * Session-only by design: preview URLs are ephemeral, not user data.
 */
export function fetchItunesSongs(term: string, limit: number): Promise<ItunesSongHit[]> {
  const key = `${normalizeTerm(term)}::${limit}`
  const cached = inflight.get(key)
  if (cached) return cached

  const request = fetch(
    `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=song&limit=${limit}`,
    { signal: AbortSignal.timeout(5000) },
  )
    .then(async (res) => {
      if (!res.ok) return []
      const data = (await res.json()) as { results?: ItunesSongHit[] }
      return data.results ?? []
    })
    .catch(() => [])

  inflight.set(key, request)
  evictIfNeeded()
  return request
}
