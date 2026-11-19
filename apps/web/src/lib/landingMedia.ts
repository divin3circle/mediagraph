const TMDB_IMG = "https://image.tmdb.org/t/p"

export interface LandingMediaBundle {
  heroDeck: string[]
  slides: string[]
  privacyDeck: string[]
  artistsTop: string[]
  artistsBot: string[]
  storyPile: string[]
  storySoundtracks: string
  storyCircles: string
  archive: string[]
  wallArtists: string[]
  duneBanner: string
  curatorAvatar: string
  ctaThumbs: string[]
  duoVault: string
  duoWatchlist: string
}

async function fetchJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, { next: { revalidate: 86400 } })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

async function searchTmdbMovie(
  title: string,
  apiKey: string,
  type: "poster" | "backdrop" = "poster",
  size = "w500",
): Promise<string | null> {
  if (!apiKey) return null
  const url = `https://api.themoviedb.org/3/search/movie?api_key=${encodeURIComponent(apiKey)}&query=${encodeURIComponent(title)}&include_adult=false`
  const data = await fetchJson<{
    results?: Array<{ poster_path?: string | null; backdrop_path?: string | null }>
  }>(url)
  const hit = data?.results?.find((r) => (type === "backdrop" ? r.backdrop_path : r.poster_path))
  const path = type === "backdrop" ? hit?.backdrop_path : hit?.poster_path
  return path ? `${TMDB_IMG}/${size}${path}` : null
}

async function searchTmdbPerson(name: string, apiKey: string, size = "w342"): Promise<string | null> {
  if (!apiKey) return null
  const url = `https://api.themoviedb.org/3/search/person?api_key=${encodeURIComponent(apiKey)}&query=${encodeURIComponent(name)}&include_adult=false`
  const data = await fetchJson<{
    results?: Array<{ profile_path?: string | null }>
  }>(url)
  const path = data?.results?.find((r) => r.profile_path)?.profile_path
  return path ? `${TMDB_IMG}/${size}${path}` : null
}

async function fetchPopularTmdbPeople(apiKey: string, pages = [1, 2]): Promise<string[]> {
  if (!apiKey) return []
  const responses = await Promise.all(
    pages.map((p) =>
      fetchJson<{ results?: Array<{ profile_path?: string | null }> }>(
        `https://api.themoviedb.org/3/person/popular?api_key=${encodeURIComponent(apiKey)}&page=${p}`,
      ),
    ),
  )
  const urls: string[] = []
  for (const res of responses) {
    for (const person of res?.results ?? []) {
      if (person.profile_path) {
        urls.push(`${TMDB_IMG}/w342${person.profile_path}`)
      }
    }
  }
  return urls
}

async function searchItunesAlbum(term: string): Promise<string | null> {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&media=music&entity=album&limit=3`
  const data = await fetchJson<{
    results?: Array<{ artworkUrl100?: string }>
  }>(url)
  const art = data?.results?.[0]?.artworkUrl100
  return art ? art.replace("100x100bb", "600x600bb") : null
}

async function searchOpenLibraryCover(title: string): Promise<string | null> {
  const url = `https://openlibrary.org/search.json?title=${encodeURIComponent(title)}&limit=3&fields=cover_i`
  const data = await fetchJson<{
    docs?: Array<{ cover_i?: number }>
  }>(url)
  const coverId = data?.docs?.find((d) => typeof d.cover_i === "number")?.cover_i
  return coverId ? `https://covers.openlibrary.org/b/id/${coverId}-L.jpg` : null
}

const FALLBACK_COVERS = {
  piranesi: "https://covers.openlibrary.org/b/id/10521270-L.jpg",
  inRainbows: "https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/dd/50/c7/dd50c790-99ac-d3d0-f688-167c4c4f4c84/634904032463.png/600x600bb.jpg",
  norwegianWood: "https://covers.openlibrary.org/b/id/8231856-L.jpg",
  neuromancer: "https://covers.openlibrary.org/b/id/8228691-L.jpg",
  apollo: "https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/7b/27/32/7b27323c-741b-d925-830d-596a1689e64c/00602577760075.rgb.jpg/600x600bb.jpg",
  dune: "https://covers.openlibrary.org/b/id/12547191-L.jpg",
}

const CURATED_ARTISTS = [
  "Denis Villeneuve",
  "Hans Zimmer",
  "Wong Kar-wai",
  "Christopher Nolan",
  "Hayao Miyazaki",
  "Greta Gerwig",
  "Bong Joon-ho",
  "Sofia Coppola",
  "Celine Sciamma",
  "Ryuichi Sakamoto",
  "Thom Yorke",
  "Jonny Greenwood",
  "David Lynch",
  "Stanley Kubrick",
]

export async function getLandingMedia(): Promise<LandingMediaBundle> {
  const apiKey = process.env.TMDB_API_KEY ?? ""

  const [
    piranesi,
    inRainbows,
    norwegianWood,
    pastLivesPoster,
    neuromancer,
    br2049Poster,
    apollo,
    duneBook,
    duneTwoBackdrop,
    br2049Backdrop,
    arrivalBackdrop,
    moodForLovePoster,
    kidA,
    solarisPoster,
    leftHandBook,
    herPoster,
    substrata,
    untrue,
    spiritedPoster,
    kafkaBook,
    interstellarBackdrop,
    pastLivesBackdrop,
    bladeRunnerPoster,
    maxRichter,
    arrivalPoster,
    duneTwoPoster,
    popularPeople,
    curatedArtistPortraits,
  ] = await Promise.all([
    searchOpenLibraryCover("Piranesi Susanna Clarke"),
    searchItunesAlbum("In Rainbows Radiohead"),
    searchOpenLibraryCover("Norwegian Wood Haruki Murakami"),
    searchTmdbMovie("Past Lives", apiKey, "poster", "w500"),
    searchOpenLibraryCover("Neuromancer William Gibson"),
    searchTmdbMovie("Blade Runner 2049", apiKey, "poster", "w500"),
    searchItunesAlbum("Apollo Atmospheres and Soundtracks Brian Eno"),
    searchOpenLibraryCover("Dune Frank Herbert"),
    searchTmdbMovie("Dune: Part Two", apiKey, "backdrop", "w1280"),
    searchTmdbMovie("Blade Runner 2049", apiKey, "backdrop", "w1280"),
    searchTmdbMovie("Arrival", apiKey, "backdrop", "w1280"),
    searchTmdbMovie("In the Mood for Love", apiKey, "poster", "w500"),
    searchItunesAlbum("Kid A Radiohead"),
    searchTmdbMovie("Solaris", apiKey, "poster", "w500"),
    searchOpenLibraryCover("The Left Hand of Darkness"),
    searchTmdbMovie("Her", apiKey, "poster", "w500"),
    searchItunesAlbum("Substrata Biosphere"),
    searchItunesAlbum("Untrue Burial"),
    searchTmdbMovie("Spirited Away", apiKey, "poster", "w500"),
    searchOpenLibraryCover("Kafka on the Shore"),
    searchTmdbMovie("Interstellar", apiKey, "backdrop", "w1280"),
    searchTmdbMovie("Past Lives", apiKey, "backdrop", "w1280"),
    searchTmdbMovie("Blade Runner", apiKey, "poster", "w500"),
    searchItunesAlbum("The Blue Notebooks Max Richter"),
    searchTmdbMovie("Arrival", apiKey, "poster", "w500"),
    searchTmdbMovie("Dune: Part Two", apiKey, "poster", "w780"),
    fetchPopularTmdbPeople(apiKey, [1, 2]),
    Promise.all(CURATED_ARTISTS.map((name) => searchTmdbPerson(name, apiKey, "w342"))),
  ])

  const heroDeck = [
    piranesi ?? FALLBACK_COVERS.piranesi,
    inRainbows ?? FALLBACK_COVERS.inRainbows,
    norwegianWood ?? FALLBACK_COVERS.norwegianWood,
    pastLivesPoster ?? FALLBACK_COVERS.piranesi,
    neuromancer ?? FALLBACK_COVERS.neuromancer,
    br2049Poster ?? FALLBACK_COVERS.neuromancer,
    apollo ?? FALLBACK_COVERS.apollo,
    duneBook ?? FALLBACK_COVERS.dune,
  ]

  const slides = [
    duneTwoBackdrop ?? heroDeck[7],
    br2049Backdrop ?? heroDeck[5],
    arrivalBackdrop ?? heroDeck[3],
  ]

  const privacyDeck = [
    moodForLovePoster ?? heroDeck[3],
    kidA ?? heroDeck[1],
    solarisPoster ?? heroDeck[5],
    leftHandBook ?? heroDeck[0],
    herPoster ?? heroDeck[3],
    substrata ?? heroDeck[6],
  ]

  // Build unique artist portrait pools (16 top, 16 bottom, 14 wall)
  const resolvedCurated = curatedArtistPortraits.filter((u): u is string => Boolean(u))
  const uniquePool: string[] = []
  for (const url of [...resolvedCurated, ...popularPeople]) {
    if (!uniquePool.includes(url)) uniquePool.push(url)
  }

  const fallbackTilePool = [...heroDeck, ...privacyDeck]
  const pickAt = (pool: string[], idx: number) =>
    pool[idx] ?? fallbackTilePool[idx % fallbackTilePool.length]

  const artistsTop = Array.from({ length: 16 }, (_, i) => pickAt(uniquePool, i))
  const artistsBot = Array.from({ length: 16 }, (_, i) => pickAt(uniquePool, i + 16))
  const wallArtists = Array.from({ length: 14 }, (_, i) => pickAt(resolvedCurated.length >= 14 ? resolvedCurated : uniquePool, i))

  const archive = [
    apollo ?? FALLBACK_COVERS.apollo,
    bladeRunnerPoster ?? heroDeck[5],
    pastLivesPoster ?? heroDeck[3],
    maxRichter ?? heroDeck[1],
    moodForLovePoster ?? heroDeck[2],
    substrata ?? heroDeck[6],
    arrivalPoster ?? heroDeck[7],
    untrue ?? heroDeck[4],
  ]

  return {
    heroDeck,
    slides,
    privacyDeck,
    artistsTop,
    artistsBot,
    storyPile: [
      untrue ?? heroDeck[1],
      spiritedPoster ?? heroDeck[3],
      kafkaBook ?? heroDeck[2],
    ],
    storySoundtracks: interstellarBackdrop ?? slides[0],
    storyCircles: pastLivesBackdrop ?? slides[2],
    archive,
    wallArtists,
    duneBanner: duneTwoPoster ?? heroDeck[7],
    curatorAvatar: wallArtists[1] ?? wallArtists[0],
    ctaThumbs: [
      heroDeck[4],
      heroDeck[5],
      heroDeck[2],
      heroDeck[1],
      heroDeck[0],
    ],
    duoVault: pastLivesPoster ?? heroDeck[3],
    duoWatchlist: br2049Poster ?? heroDeck[5],
  }
}
