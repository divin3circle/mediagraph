"use client"

import React, { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "framer-motion"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Moon,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
} from "lucide-react"
import GradualBlur from "@/components/ui/GradualBlur"
import Ribbon from "@/components/ui/ribbon"
import { useAuth } from "@/hooks/useAuth"
import { useDebounce } from "@/hooks/useDebounce"
import { useToast } from "@/components/ui/ToastProvider"
import { completeUserOnboarding } from "@/lib/userProfile"
import { computeSeedHash, saveCachedForYou } from "@/lib/forYouCache"
import type { ForYouRecommendation } from "@/mock/forYouData"
import { PlatformLogo } from "./PlatformLogos"
import type { CatalogSearchCategory, CatalogSearchItem } from "@/app/api/catalog/search/route"

const IMG_BASE = "https://kedhar-components.pages.dev/easel-showcase-template/"
const pic = (k: string) => `${IMG_BASE}${k}.webp`

// ============================================================================
// STEP 1: NEUTRAL EDITORIAL ILLUSTRATIONS (Playing with Background & Foreground)
// ============================================================================

function VaultIllustration({ active }: { active: boolean }) {
  return (
    <div>
       <img src="/vault.png" alt="Vault" />
   </div>
  )
}

function SoundtrackIllustration({ active }: { active: boolean }) {
  return (
    <img src="/reading.png" alt="Vault" />
  )
}

function SocialClubIllustration({ active }: { active: boolean }) {
  return (
    <img src="/club.png" alt="Vault" />
  )
}

// ============================================================================
// OFFICIAL BRAND LOGOS (SVG) FOR MUSIC, MOVIES & BOOKS PLATFORMS
// ============================================================================

function SpotifyLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-9 h-9" fill="none">
      <circle cx="12" cy="12" r="11" fill="#1DB954" />
      <path
        d="M16.9 10.6C13.9 8.8 8.9 8.6 6 9.5c-.5.1-1-.1-1.1-.6-.1-.5.1-1 .6-1.1 3.3-1 8.8-.8 12.3 1.3.4.3.6.8.3 1.3-.3.4-.8.5-1.2.2zm-.3 2.8c-.2.4-.7.5-1.1.3-2.5-1.5-6.3-2-9.3-1.1-.4.1-.9-.1-1-.5-.1-.4.1-.9.5-1 3.4-1 7.6-.5 10.5 1.3.4.2.6.7.4 1zm-1.2 2.7c-.2.3-.6.4-.9.2-2.2-1.3-5-1.6-8.2-.9-.3.1-.7-.1-.8-.5-.1-.3.1-.7.5-.8 3.6-.8 6.7-.5 9.2 1.1.3.2.4.6.2.9z"
        fill="#ffffff"
      />
    </svg>
  )
}

function AppleMusicLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-9 h-9" fill="none">
      <defs>
        <linearGradient id="amGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FA233B" />
          <stop offset="100%" stopColor="#FB5C74" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="22" height="22" rx="6" fill="url(#amGrad)" />
      <path
        d="M16.5 6.3v7.9c0 1.4-1.1 2.4-2.5 2.4-1.2 0-2.1-.8-2.1-1.9 0-1.2 1-2.1 2.3-2.1.4 0 .7.1 1 .2V8.9l-5 1v5.5c0 1.4-1.1 2.4-2.5 2.4-1.2 0-2.1-.8-2.1-1.9 0-1.2 1-2.1 2.3-2.1.4 0 .7.1 1 .2V7.6c0-.6.4-1.1 1-1.2l5.4-1.1c.7-.1 1.2.3 1.2 1z"
        fill="#ffffff"
      />
    </svg>
  )
}

function YouTubeMusicLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-9 h-9" fill="none">
      <circle cx="12" cy="12" r="11" fill="#FF0000" />
      <circle cx="12" cy="12" r="6.5" stroke="#ffffff" strokeWidth="1.5" />
      <polygon points="10.5,9.3 15.2,12 10.5,14.7" fill="#ffffff" />
    </svg>
  )
}

function YouTubeLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-9 h-9" fill="none">
      <rect x="1" y="4" width="22" height="16" rx="4.5" fill="#FF0000" />
      <polygon points="10,8.5 16,12 10,15.5" fill="#ffffff" />
    </svg>
  )
}

function TidalLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-9 h-9" fill="none">
      <rect x="1" y="1" width="22" height="22" rx="6" fill="#141414" />
      <polygon points="12,7 14.5,9.5 12,12 9.5,9.5" fill="#ffffff" />
      <polygon points="7,9.5 9.5,12 7,14.5 4.5,12" fill="#ffffff" />
      <polygon points="17,9.5 19.5,12 17,14.5 14.5,12" fill="#ffffff" />
      <polygon points="12,12 14.5,14.5 12,17 9.5,14.5" fill="#ffffff" />
    </svg>
  )
}

function SoundCloudLogo() {
  return (
    <svg viewBox="0 0 24 24" className="w-9 h-9" fill="none">
      <rect x="1" y="1" width="22" height="22" rx="6" fill="#FF5500" />
      <path
        d="M10.5 9.5c1.8 0 3.3 1.3 3.6 3 .4-.2.8-.3 1.3-.3 1.6 0 2.9 1.3 2.9 2.9 0 1.6-1.3 2.9-2.9 2.9h-5c-.3 0-.5-.2-.5-.5V10c0-.3.2-.5.6-.5zM6 12v5.5M8 10.8v6.7"
        stroke="#ffffff"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

// ============================================================================
// STEP DATA: MUSIC, WATCH PLATFORMS, READ PLATFORMS & DYNAMIC SEED GRAPH
// ============================================================================

interface PlatformOption {
  id: string
  name: string
  subtitle: string
  status: "live" | "soon"
  coverKey: string
  logo: React.ReactNode
}

const MUSIC_PLATFORMS: PlatformOption[] = [
  {
    id: "apple_music",
    name: "Apple Music",
    subtitle: "Sync heavy rotation albums & library favorites via MusicKit",
    status: "live",
    coverKey: "b6",
    logo: <PlatformLogo id="apple-music" className="size-7" />,
  },
  {
    id: "spotify",
    name: "Spotify",
    subtitle: "Import top artists, recent rotation & saved playlists",
    status: "soon",
    coverKey: "a6",
    logo: <PlatformLogo id="spotify" className="size-7" />,
  },
  {
    id: "youtube_music",
    name: "YouTube Music",
    subtitle: "Sync mixes, live sessions & liked tracks",
    status: "soon",
    coverKey: "c4",
    logo: <PlatformLogo id="youtube-music" className="size-7" />,
  },
  {
    id: "youtube",
    name: "YouTube",
    subtitle: "Import video essays, Tiny Desk concerts & ambient mixes",
    status: "soon",
    coverKey: "c5",
    logo: <PlatformLogo id="youtube-music" className="size-7" />,
  },
  {
    id: "tidal",
    name: "TIDAL",
    subtitle: "Lossless studio masters & liner-note credits",
    status: "soon",
    coverKey: "b4",
    logo: <PlatformLogo id="tidal" className="size-7" />,
  },
  {
    id: "soundcloud",
    name: "SoundCloud",
    subtitle: "Underground DJ sets, ambient edits & indie uploads",
    status: "soon",
    coverKey: "a2",
    logo: <PlatformLogo id="soundcloud" className="size-7" />,
  },
]

interface MediaServiceCard {
  id: string
  logoId: string
  name: string
  tagline: string
  coverKey: string
}

const WATCH_SERVICES: MediaServiceCard[] = [
  { id: "netflix", logoId: "netflix", name: "Netflix", tagline: "Global series & original cinema", coverKey: "b4" },
  { id: "apple_tv", logoId: "apple-tv", name: "Apple TV+", tagline: "Sci-fi epics & prestige drama", coverKey: "a4" },
  { id: "mubi", logoId: "mubi", name: "MUBI", tagline: "Hand-picked auteur & festival cinema", coverKey: "c1" },
  { id: "prime", logoId: "prime", name: "Prime Video", tagline: "Blockbusters, rentals & indie catalog", coverKey: "c2" },
  { id: "criterion", logoId: "criterion", name: "Criterion", tagline: "Restored classics & world cinema", coverKey: "b1" },
  { id: "letterboxd", logoId: "letterboxd", name: "Letterboxd", tagline: "Sync your diary, 4-favorites & watchlist", coverKey: "a1" },
]

const READ_SERVICES: MediaServiceCard[] = [
  { id: "goodreads", logoId: "goodreads", name: "Goodreads", tagline: "Shelves, reading challenges & reviews", coverKey: "a1" },
  { id: "kindle", logoId: "kindle", name: "Amazon Kindle", tagline: "E-ink highlights & digital library", coverKey: "a5" },
  { id: "apple_books", logoId: "apple-books", name: "Apple Books", tagline: "Curated digital editions & audiobooks", coverKey: "a3" },
  { id: "storygraph", logoId: "storygraph", name: "The StoryGraph", tagline: "Mood-based pacing & stats tracking", coverKey: "b3" },
  { id: "kobo", logoId: "kobo", name: "Rakuten Kobo", tagline: "DRM-free eBooks & indie reading", coverKey: "b5" },
  { id: "physical", logoId: "apple-books", name: "Physical & Indie Shops", tagline: "Hardcovers, paperbacks & local shelves", coverKey: "c6" },
]

// ============================================================================
// STEP 5: DYNAMIC SPOTIFY-STYLE CROSS-MEDIA SEED PICKER
// ============================================================================

export interface SeedItem {
  id: string
  title: string
  creator: string
  format: "movie" | "book" | "music"
  vibe: string
  coverKey: string
  spawnedFrom?: string
  spawns?: SeedItem[]
}

const INITIAL_SEEDS: SeedItem[] = [
  {
    id: "seed-dune",
    title: "Dune",
    creator: "Frank Herbert",
    format: "book",
    vibe: "Desert Mysticism",
    coverKey: "a1",
    spawns: [
      {
        id: "spawn-hyperion",
        title: "Hyperion",
        creator: "Dan Simmons",
        format: "book",
        vibe: "Cosmic Pilgrimage",
        coverKey: "c3",
        spawnedFrom: "Dune",
      },
      {
        id: "spawn-arrival",
        title: "Arrival",
        creator: "Denis Villeneuve",
        format: "movie",
        vibe: "First Contact",
        coverKey: "b5",
        spawnedFrom: "Dune",
      },
    ],
  },
  {
    id: "seed-br2049",
    title: "Blade Runner 2049",
    creator: "Denis Villeneuve",
    format: "movie",
    vibe: "Neon Noir",
    coverKey: "b4",
    spawns: [
      {
        id: "spawn-ghost",
        title: "Ghost in the Shell",
        creator: "Mamoru Oshii",
        format: "movie",
        vibe: "Cybernetic Soul",
        coverKey: "c4",
        spawnedFrom: "Blade Runner 2049",
      },
      {
        id: "spawn-vang",
        title: "Vangelis • Blade Runner OST",
        creator: "Vangelis",
        format: "music",
        vibe: "Analog Synth Brass",
        coverKey: "c2",
        spawnedFrom: "Blade Runner 2049",
      },
    ],
  },
  {
    id: "seed-eno",
    title: "Brian Eno • Apollo",
    creator: "Brian Eno",
    format: "music",
    vibe: "Weightless Ambient",
    coverKey: "a6",
    spawns: [
      {
        id: "spawn-sakamoto",
        title: "Async",
        creator: "Ryuichi Sakamoto",
        format: "music",
        vibe: "Tactile Silence",
        coverKey: "b1",
        spawnedFrom: "Brian Eno",
      },
      {
        id: "spawn-solaris",
        title: "Solaris",
        creator: "Stanisław Lem",
        format: "book",
        vibe: "Oceanic Memory",
        coverKey: "w6",
        spawnedFrom: "Brian Eno",
      },
    ],
  },
  {
    id: "seed-past-lives",
    title: "Past Lives",
    creator: "Celine Song",
    format: "movie",
    vibe: "Quiet Longing",
    coverKey: "a4",
    spawns: [
      {
        id: "spawn-itmfl",
        title: "In the Mood for Love",
        creator: "Wong Kar-wai",
        format: "movie",
        vibe: "Velvet Melancholy",
        coverKey: "muse",
        spawnedFrom: "Past Lives",
      },
      {
        id: "spawn-aftersun",
        title: "Aftersun",
        creator: "Charlotte Wells",
        format: "movie",
        vibe: "Faded Polaroid",
        coverKey: "v9",
        spawnedFrom: "Past Lives",
      },
    ],
  },
  {
    id: "seed-murakami",
    title: "Norwegian Wood",
    creator: "Haruki Murakami",
    format: "book",
    vibe: "Rainy Tokyo",
    coverKey: "a3",
    spawns: [
      {
        id: "spawn-kafka",
        title: "Kafka on the Shore",
        creator: "Haruki Murakami",
        format: "book",
        vibe: "Surreal Dreamscape",
        coverKey: "v12",
        spawnedFrom: "Norwegian Wood",
      },
      {
        id: "spawn-evans",
        title: "Waltz for Debby",
        creator: "Bill Evans Trio",
        format: "music",
        vibe: "Nocturnal Jazz",
        coverKey: "w11",
        spawnedFrom: "Norwegian Wood",
      },
    ],
  },
  {
    id: "seed-radiohead",
    title: "In Rainbows",
    creator: "Radiohead",
    format: "music",
    vibe: "Intimate Art-Rock",
    coverKey: "b6",
    spawns: [
      {
        id: "spawn-burial",
        title: "Untrue",
        creator: "Burial",
        format: "music",
        vibe: "Nocturnal Garage",
        coverKey: "w14",
        spawnedFrom: "In Rainbows",
      },
      {
        id: "spawn-aphex",
        title: "Selected Ambient Works",
        creator: "Aphex Twin",
        format: "music",
        vibe: "Hypnotic Pulse",
        coverKey: "v5",
        spawnedFrom: "In Rainbows",
      },
    ],
  },
  {
    id: "seed-piranesi",
    title: "Piranesi",
    creator: "Susanna Clarke",
    format: "book",
    vibe: "Liminal Architecture",
    coverKey: "a5",
    spawns: [
      {
        id: "spawn-borges",
        title: "Ficciones",
        creator: "Jorge Luis Borges",
        format: "book",
        vibe: "Infinite Library",
        coverKey: "c5",
        spawnedFrom: "Piranesi",
      },
      {
        id: "spawn-richter",
        title: "The Blue Notebooks",
        creator: "Max Richter",
        format: "music",
        vibe: "Chamber Melancholy",
        coverKey: "v14",
        spawnedFrom: "Piranesi",
      },
    ],
  },
  {
    id: "seed-neuromancer",
    title: "Neuromancer",
    creator: "William Gibson",
    format: "book",
    vibe: "Cybernetic Grit",
    coverKey: "a2",
    spawns: [
      {
        id: "spawn-snowcrash",
        title: "Snow Crash",
        creator: "Neal Stephenson",
        format: "book",
        vibe: "Kinetic Metaverse",
        coverKey: "w3",
        spawnedFrom: "Neuromancer",
      },
    ],
  },
  {
    id: "seed-her",
    title: "Her",
    creator: "Spike Jonze",
    format: "movie",
    vibe: "Near-Future Soul",
    coverKey: "b2",
    spawns: [
      {
        id: "spawn-klara",
        title: "Klara and the Sun",
        creator: "Kazuo Ishiguro",
        format: "book",
        vibe: "Gentle Devotion",
        coverKey: "v2",
        spawnedFrom: "Her",
      },
    ],
  },
]

export default function OnboardingFlow() {
  const router = useRouter()
  const [step, setStep] = useState(0)
  const [direction, setDirection] = useState(1)
  const [dark, setDark] = useState(false)

  // Step 1: Primary Goal / Intent
  const [selectedGoals, setSelectedGoals] = useState<string[]>(["soundtracks"])

  // Step 2: Connected Music Platforms
  const [connectedMusic, setConnectedMusic] = useState<string[]>([])
  const [waitlistMusic, setWaitlistMusic] = useState<string[]>([])
  const [connectingPlatform, setConnectingPlatform] = useState<string | null>(null)

  // Step 3: Where You Watch
  const [selectedWatch, setSelectedWatch] = useState<string[]>(["netflix", "mubi"])

  // Step 4: Where You Read
  const [selectedRead, setSelectedRead] = useState<string[]>(["goodreads", "physical"])

  // Step 5: Real Data Seed Picker (TanStack Query + Debounce)
  const [selectedSeeds, setSelectedSeeds] = useState<CatalogSearchItem[]>([])
  const [formatFilter, setFormatFilter] = useState<CatalogSearchCategory>("all")
  const [searchTerm, setSearchTerm] = useState("")
  const debouncedSearch = useDebounce(searchTerm, 350)
  const [page, setPage] = useState(1)
  const [extraItems, setExtraItems] = useState<CatalogSearchItem[]>([])
  const [spawnedMap, setSpawnedMap] = useState<Record<string, CatalogSearchItem[]>>({})
  const [loadingMore, setLoadingMore] = useState(false)
  const [hasMore, setHasMore] = useState(true)
  const [refreshNonce, setRefreshNonce] = useState(0)

  useEffect(() => {
    setPage(1)
    setExtraItems([])
    setSpawnedMap({})
    setHasMore(true)
  }, [formatFilter, debouncedSearch, refreshNonce])

  React.useEffect(() => {
    if (typeof window === "undefined") return
    const saved = window.localStorage.getItem("mediagraph_theme")
    const isDark = saved
      ? saved === "dark"
      : document.documentElement.classList.contains("dark") ||
        window.matchMedia("(prefers-color-scheme: dark)").matches
    setDark(isDark)
    document.documentElement.classList.toggle("dark", isDark)
  }, [])

  const toggleTheme = () => {
    setDark((prev) => {
      const next = !prev
      if (typeof window !== "undefined") {
        window.localStorage.setItem("mediagraph_theme", next ? "dark" : "light")
        document.documentElement.classList.toggle("dark", next)
      }
      return next
    })
  }

  const { data: catalogData, isFetching: isCatalogFetching } = useQuery<{
    items: CatalogSearchItem[]
  }>({
    queryKey: ["onboarding-catalog", formatFilter, debouncedSearch, refreshNonce],
    queryFn: async () => {
      const res = await fetch(
        `/api/catalog/search?category=${encodeURIComponent(formatFilter)}&q=${encodeURIComponent(debouncedSearch)}&page=1`,
      )
      if (!res.ok) throw new Error("Failed to fetch catalog")
      return (await res.json()) as { items: CatalogSearchItem[] }
    },
  })

  const liveCatalogItems = useMemo(() => catalogData?.items ?? [], [catalogData])

  const displayedCatalogItems = useMemo(() => {
    const seen = new Set<string>()
    const merged: CatalogSearchItem[] = []
    const pushUnique = (item: CatalogSearchItem) => {
      if (seen.has(item.canonicalId)) return
      seen.add(item.canonicalId)
      merged.push(item)
    }
    for (const item of [...liveCatalogItems, ...extraItems]) {
      pushUnique(item)
      const spawned = spawnedMap[item.canonicalId]
      if (spawned) {
        for (const s of spawned) {
          pushUnique(s)
        }
      }
    }
    return merged
  }, [liveCatalogItems, extraItems, spawnedMap])

  const handleLoadMore = async () => {
    if (loadingMore || isCatalogFetching) return
    const nextPage = page + 1
    setLoadingMore(true)
    try {
      const res = await fetch(
        `/api/catalog/search?category=${encodeURIComponent(formatFilter)}&q=${encodeURIComponent(debouncedSearch)}&page=${nextPage}`,
      )
      if (!res.ok) return
      const data = (await res.json()) as { items: CatalogSearchItem[] }
      if (data.items.length === 0) {
        setHasMore(false)
      } else {
        setExtraItems((prev) => [...prev, ...data.items])
        setPage(nextPage)
        if (data.items.length < 8) {
          setHasMore(false)
        }
      }
    } finally {
      setLoadingMore(false)
    }
  }

  const handleRefreshCatalog = () => {
    setRefreshNonce((prev) => prev + 1)
  }

  const loadMusicKit = async (): Promise<void> => {
    if (typeof window === "undefined") return
    const win = window as unknown as { MusicKit?: unknown }
    if (win.MusicKit) return
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script")
      script.src = "https://js-cdn.music.apple.com/musickit/v3/musickit.js"
      script.async = true
      script.onload = () => resolve()
      script.onerror = () => reject(new Error("Could not load Apple MusicKit JS"))
      document.head.appendChild(script)
    })
  }

  const handleToggleMusicConnect = async (platform: PlatformOption) => {
    if (platform.status === "soon") {
      const joining = !waitlistMusic.includes(platform.id)
      setWaitlistMusic((prev) =>
        joining ? [...prev, platform.id] : prev.filter((x) => x !== platform.id),
      )
      if (joining) {
        showToast({
          title: `Added ${platform.name} to waitlist`,
          description: "We'll notify you as soon as direct sync launches.",
          variant: "success",
        })
      }
      return
    }

    if (connectedMusic.includes(platform.id)) {
      setConnectedMusic((prev) => prev.filter((x) => x !== platform.id))
      return
    }

    setConnectingPlatform(platform.id)
    try {
      const res = await fetch("/api/apple-music/token")
      const data = (await res.json()) as { configured?: boolean; developerToken?: string }
      if (!data.configured || !data.developerToken) {
        showToast({
          title: "Apple Music token unavailable",
          description: "Check APPLE_TEAM_ID / APPLE_KEY_ID in .env.local.",
          variant: "destructive",
        })
        return
      }

      await loadMusicKit()
      const mk = (window as unknown as {
        MusicKit?: {
          configure: (opts: { developerToken: string; app: { name: string; build: string } }) => Promise<{
            authorize: () => Promise<string>
          }>
        }
      }).MusicKit

      if (mk) {
        const instance = await mk.configure({
          developerToken: data.developerToken,
          app: { name: "Media Graph", build: "1.0.0" },
        })
        const userToken = await instance.authorize()
        if (!userToken) {
          throw new Error("No Apple Music user token returned")
        }
      }

      setConnectedMusic((prev) => [...prev, platform.id])
      showToast({
        title: "Apple Music connected",
        description: "Your Apple Music taste profile is ready to sync.",
        variant: "success",
      })
    } catch {
      showToast({
        title: "Apple Music not connected",
        description:
          "Apple requires an active Apple Music subscription on the signed-in Apple ID to authorize library access. You can skip this and pick music in the last step.",
        variant: "destructive",
      })
    } finally {
      setConnectingPlatform(null)
    }
  }

  const handleToggleSeed = (item: CatalogSearchItem) => {
    const isAlreadySelected = selectedSeeds.some((x) => x.id === item.id)
    setSelectedSeeds((prev) =>
      isAlreadySelected ? prev.filter((x) => x.id !== item.id) : [...prev, item],
    )

    if (!isAlreadySelected && !spawnedMap[item.canonicalId]) {
      void fetch(
        `/api/catalog/search?relatedCanonical=${encodeURIComponent(item.canonicalId)}&relatedTitle=${encodeURIComponent(item.title)}`,
      )
        .then((res) => (res.ok ? (res.json() as Promise<{ items: CatalogSearchItem[] }>) : null))
        .then((data) => {
          if (data && data.items.length > 0) {
            setSpawnedMap((prev) => ({
              ...prev,
              [item.canonicalId]: data.items,
            }))
          }
        })
        .catch(() => {})
    }
  }

  const totalSteps = 5

  const { user, refreshProfile } = useAuth()
  const { showToast } = useToast()
  const queryClient = useQueryClient()

  const finishMutation = useMutation({
    mutationFn: async () => {
      const allPlatforms = [...connectedMusic, ...selectedWatch, ...selectedRead]
      const seedLibraryItems = selectedSeeds.map((s, idx) => ({
        id: `onboard-${s.id}-${idx}`,
        canonicalId: s.canonicalId,
        title: s.title,
        creator: s.subtitle,
        mediaType: s.mediaType,
        coverUrl: s.image,
        vibeTags: [s.badge.toLowerCase().replace(/\s+/g, "-"), "onboarding-seed"],
        moodSummary: s.overview || `${s.title} (${s.subtitle})`,
        curatorNote: "Selected during onboarding",
        pacing: "measured" as const,
        inferenceSource: "cloud" as const,
        createdAt: Date.now() - idx,
      }))

      if (typeof window !== "undefined") {
        window.localStorage.setItem(
          "mediagraph_onboarding_v1",
          JSON.stringify({
            goals: selectedGoals,
            musicPlatforms: connectedMusic,
            waitlistPlatforms: waitlistMusic,
            watchPlatforms: selectedWatch,
            readPlatforms: selectedRead,
            seedIds: selectedSeeds.map((s) => s.id),
            completedAt: Date.now(),
          }),
        )
      }

      if (user) {
        await completeUserOnboarding(user.uid, {
          connectedPlatforms: allPlatforms,
          seedItems: seedLibraryItems,
        })
        await refreshProfile()
      }

      // Non-blocking pre-warm of personalized For You feed
      const uid = user?.uid ?? "guest"
      const seeds = selectedSeeds.map((s) => ({
        title: s.title,
        creator: s.subtitle,
        mediaType: s.mediaType,
      }))
      const seedHash = computeSeedHash(seeds, allPlatforms)
      void fetch("/api/for-you", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seeds, connectedPlatforms: allPlatforms }),
      })
        .then((res) =>
          res.ok
            ? (res.json() as Promise<{
                source: "gemini" | "fallback"
                generatedAt: number
                items: ForYouRecommendation[]
              }>)
            : null,
        )
        .then(async (data) => {
          if (data && data.items.length > 0) {
            const bundle = {
              uid,
              seedHash,
              items: data.items,
              source: data.source,
              generatedAt: data.generatedAt,
            }
            await saveCachedForYou(bundle)
            queryClient.setQueryData(["for-you", uid, seedHash], bundle)
          }
        })
        .catch(() => {})
    },
    onSuccess: () => {
      showToast({
        title: `Welcome to Media Graph, ${user?.displayName || "Curator"}`,
        description: "Your living taste graph is ready to explore.",
        variant: "success",
      })
      router.replace("/dashboard")
    },
  })

  const goNext = () => {
    if (step < totalSteps - 1) {
      setDirection(1)
      setStep((s) => s + 1)
    } else {
      finishMutation.mutate()
    }
  }

  const goBack = () => {
    if (step > 0) {
      setDirection(-1)
      setStep((s) => s - 1)
    } else {
      router.push("/signin")
    }
  }

  const stepHeaders = [
    {
      eyebrow: "Onboarding",
      title: "How would you like to experience Media Graph?",
      subtitle:
        "Choose what matters most to your taste journey. We’ll tailor your personal vault, soundtracks, and rooms around it.",
    },
    {
      eyebrow: "Music Ecosystem",
      title: "Where do you listen to music?",
      subtitle:
        "Connect Spotify or Apple Music to import your heavy rotation, or select upcoming platforms you want linked to your graph.",
    },
    {
      eyebrow: "Cinema & Series",
      title: "Where do you watch movies and shows?",
      subtitle:
        "Select the platforms you use most so Watch Night rooms can recommend films everyone in your circle can stream.",
    },
    {
      eyebrow: "Books & Literature",
      title: "Where do you read or listen to books?",
      subtitle:
        "Pick your favorite reading ecosystems to pair your current reads with custom instrumental soundtracks.",
    },
    {
      eyebrow: "Taste Calibration",
      title: "Pick 5 or more movies, books & artists you love",
      subtitle:
        "Tap any card—watch the grid dynamically expand with closely connected films, books, and albums right beside your picks.",
    },
  ]

  const currentHeader = stepHeaders[step]

  return (
    <div className="min-h-[100dvh] w-full flex flex-col justify-between bg-background text-foreground px-5 py-7 sm:px-10 sm:py-10 md:px-16 md:py-12 font-sans transition-colors duration-300">
      {/* Top Bar: Skip & Theme Toggle Only (No Brand Logo) */}
      <div className="w-full max-w-5xl mx-auto flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => finishMutation.mutate()}
          disabled={finishMutation.isPending}
          className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
        >
          Skip for now
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="flex size-8 items-center justify-center rounded-full border border-border bg-card text-foreground hover:bg-secondary transition-colors cursor-pointer"
        >
          {dark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
        </button>
      </div>

      {/* Main Uncontained Content Area */}
      <div className="w-full max-w-5xl mx-auto my-auto py-6">
        {/* Step Header */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="inline-block text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground mb-2.5">
            {currentHeader.eyebrow}
          </span>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight text-foreground leading-tight">
            {currentHeader.title}
          </h1>
          <p className="mt-3 text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-xl mx-auto">
            {currentHeader.subtitle}
          </p>
        </div>

        {/* Animated Step Body */}
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={step}
            custom={direction}
            initial={{ opacity: 0, x: direction * 36, filter: "blur(4px)" }}
            animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, x: direction * -36, filter: "blur(4px)" }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
          >
            {/* ========================================================= */}
            {/* STEP 0: 3 ILLUSTRATIVE CARDS (Neutral Foreground/Background) */}
            {/* ========================================================= */}
            {step === 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
                {[
                  {
                    id: "vault",
                    title: "Personal Taste Vault",
                    renderArt: (active: boolean) => <VaultIllustration active={active} />,
                  },
                  {
                    id: "soundtracks",
                    title: "Reading Soundtracks",
                    renderArt: (active: boolean) => <SoundtrackIllustration active={active} />,
                  },
                  {
                    id: "social",
                    title: "Social Watch & Book Clubs",
                    renderArt: (active: boolean) => <SocialClubIllustration active={active} />,
                  },
                ].map((card) => {
                  const isSelected = selectedGoals.includes(card.id)
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() =>
                        setSelectedGoals((prev) =>
                          prev.includes(card.id)
                            ? prev.length > 1
                              ? prev.filter((x) => x !== card.id)
                              : prev
                            : [...prev, card.id],
                        )
                      }
                      className={`group relative flex flex-col items-center justify-between rounded-2xl p-7 text-center transition-all duration-200 cursor-pointer border ${
                        isSelected
                          ? "border-foreground bg-foreground/[0.06] shadow-xs"
                          : "border-border bg-card hover:border-foreground/40"
                      }`}
                    >
                      <div className="w-full py-2 flex items-center justify-center">
                        {card.renderArt(isSelected)}
                      </div>
                      <h3 className="mt-4 text-base font-medium text-foreground">
                        {card.title}
                      </h3>
                    </button>
                  )
                })}
              </div>
            )}

            {/* ========================================================= */}
            {/* STEP 1: MUSIC PLATFORMS (Full-Bleed Image Cards + Blur)    */}
            {/* ========================================================= */}
            {step === 1 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-4xl mx-auto">
                {MUSIC_PLATFORMS.map((platform) => {
                  const isConnected =
                    platform.status === "live"
                      ? connectedMusic.includes(platform.id)
                      : waitlistMusic.includes(platform.id)
                  const isConnecting = connectingPlatform === platform.id
                  return (
                    <button
                      key={platform.id}
                      type="button"
                      onClick={() => handleToggleMusicConnect(platform)}
                      className={`group relative h-68 overflow-hidden rounded-2xl text-left transition-all duration-300 cursor-pointer border-2 ${
                        isConnected
                          ? "border-foreground ring-2 ring-foreground/20 shadow-md"
                          : "border-transparent hover:border-foreground/40"
                      }`}
                    >
                      {/* Full-bleed background image */}
                      <img
                        src={pic(platform.coverKey)}
                        alt={platform.name}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      {/* GradualBlur bottom overlay for crisp legibility */}
                      <GradualBlur
                        position="bottom"
                        height="9rem"
                        strength={2.2}
                        layers={8}
                        curve="bezier"
                        tint="rgba(10, 10, 14, 0.85)"
                        zIndex={2}
                      />

                      {/* Top status badge & check */}
                      <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between z-10">
                        <span
                          className={`text-[10px] font-semibold px-2.5 py-1 rounded-full backdrop-blur-md ${
                            platform.status === "live"
                              ? "bg-white/90 text-zinc-900"
                              : "bg-black/55 text-white border border-white/20"
                          }`}
                        >
                          {platform.status === "live" ? "Direct Connect" : "Coming Soon"}
                        </span>

                        <span
                          className={`size-6 rounded-full flex items-center justify-center transition-colors ${
                            isConnected
                              ? "bg-white text-black shadow-md"
                              : "bg-black/45 text-white/70 border border-white/20"
                          }`}
                        >
                          <Check className="size-3.5" />
                        </span>
                      </div>

                      {/* Bottom overlaid logo + title + description + status */}
                      <div className="absolute inset-x-3.5 bottom-3.5 flex flex-col gap-2 text-white z-10">
                        <div className="flex items-center gap-2.5">
                          <div className="rounded-xl bg-white/95 p-1 shadow-md shrink-0">
                            {platform.logo}
                          </div>
                          <div>
                            <div className="text-base font-bold leading-tight">
                              {platform.name}
                            </div>
                            <div className="text-[11px] font-medium text-white/80">
                              {isConnecting
                                ? "Connecting OAuth..."
                                : isConnected
                                  ? platform.status === "live"
                                    ? "Connected ✓"
                                    : "Saved to Waitlist ✓"
                                  : platform.status === "live"
                                    ? `Tap to Connect`
                                    : "Tap to Notify"}
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-white/80 leading-snug line-clamp-2">
                          {platform.subtitle}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}

            {/* ========================================================= */}
            {/* STEP 2: WHERE DO YOU WATCH MOVIES & SHOWS? (Full-Bleed)    */}
            {/* ========================================================= */}
            {step === 2 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-4xl mx-auto">
                {WATCH_SERVICES.map((svc) => {
                  const isSelected = selectedWatch.includes(svc.id)
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() =>
                        setSelectedWatch((prev) =>
                          prev.includes(svc.id) ? prev.filter((x) => x !== svc.id) : [...prev, svc.id],
                        )
                      }
                      className={`group relative h-68 overflow-hidden rounded-2xl text-left transition-all duration-300 cursor-pointer border-2 ${
                        isSelected
                          ? "border-foreground ring-2 ring-foreground/20 shadow-md"
                          : "border-transparent hover:border-foreground/40"
                      }`}
                    >
                      <img
                        src={pic(svc.coverKey)}
                        alt={svc.name}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/10" />
                      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 to-transparent backdrop-blur-[2px]" />

                      <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between">
                        <div className="rounded-xl bg-white/95 p-1 shadow-md">
                          <PlatformLogo id={svc.logoId} className="size-7" />
                        </div>
                        <span
                          className={`size-6 rounded-full flex items-center justify-center transition-colors ${
                            isSelected
                              ? "bg-white text-black shadow-md"
                              : "bg-black/45 text-white/70 border border-white/20"
                          }`}
                        >
                          <Check className="size-3.5" />
                        </span>
                      </div>

                      <div className="absolute inset-x-3.5 bottom-3.5 text-white">
                        <div className="font-bold text-base leading-tight">{svc.name}</div>
                        <p className="text-xs text-white/80 mt-1 line-clamp-1">{svc.tagline}</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}

            {/* ========================================================= */}
            {/* STEP 3: WHERE DO YOU READ & DISCOVER BOOKS? (Full-Bleed)   */}
            {/* ========================================================= */}
            {step === 3 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-4xl mx-auto">
                {READ_SERVICES.map((svc) => {
                  const isSelected = selectedRead.includes(svc.id)
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() =>
                        setSelectedRead((prev) =>
                          prev.includes(svc.id) ? prev.filter((x) => x !== svc.id) : [...prev, svc.id],
                        )
                      }
                      className={`group relative h-68 overflow-hidden rounded-2xl text-left transition-all duration-300 cursor-pointer border-2 ${
                        isSelected
                          ? "border-foreground ring-2 ring-foreground/20 shadow-md"
                          : "border-transparent hover:border-foreground/40"
                      }`}
                    >
                      <img
                        src={pic(svc.coverKey)}
                        alt={svc.name}
                        className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-black/10" />
                      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 to-transparent backdrop-blur-[2px]" />

                      <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between">
                        <div className="rounded-xl bg-white/95 p-1 shadow-md">
                          <PlatformLogo id={svc.logoId} className="size-7" />
                        </div>
                        <span
                          className={`size-6 rounded-full flex items-center justify-center transition-colors ${
                            isSelected
                              ? "bg-white text-black shadow-md"
                              : "bg-black/45 text-white/70 border border-white/20"
                          }`}
                        >
                          <Check className="size-3.5" />
                        </span>
                      </div>

                      <div className="absolute inset-x-3.5 bottom-3.5 text-white">
                        <div className="font-bold text-base leading-tight">{svc.name}</div>
                        <p className="text-xs text-white/80 mt-1 line-clamp-1">{svc.tagline}</p>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}

            {/* ========================================================= */}
            {/* STEP 4: DYNAMIC SPOTIFY-STYLE CROSS-MEDIA SEED PICKER     */}
            {/* ========================================================= */}
            {step === 4 && (
              <div className="max-w-4xl mx-auto flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="relative flex-1">
                    <Search className="size-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Search real movies, TV shows, artists, albums, or books..."
                      className="w-full pl-9 pr-4 py-2 rounded-full border border-border bg-card text-foreground text-xs sm:text-sm focus:outline-none focus:border-foreground"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                    {(
                      [
                        { id: "all", label: "All" },
                        { id: "movie", label: "Movies" },
                        { id: "tv", label: "TV Shows" },
                        { id: "music", label: "Music" },
                        { id: "artist", label: "Artists" },
                        { id: "book", label: "Books" },
                      ] as const
                    ).map((fmt) => (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => setFormatFilter(fmt.id)}
                        className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                          formatFilter === fmt.id
                            ? "bg-foreground text-background"
                            : "bg-secondary text-muted-foreground hover:text-foreground"
                        }`}
                      >
                        {fmt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {isCatalogFetching ? (
                  <div className="min-h-[320px] flex flex-col items-center justify-center gap-3">
                    <Ribbon size={32} />
                    <span className="text-xs text-muted-foreground">
                      Loading catalog…
                    </span>
                  </div>
                ) : displayedCatalogItems.length === 0 ? (
                  <div className="min-h-[260px] flex flex-col items-center justify-center gap-3 text-center">
                    <p className="text-sm text-muted-foreground">
                      No items found for this filter.
                    </p>
                    <button
                      type="button"
                      onClick={handleRefreshCatalog}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold bg-secondary text-foreground hover:bg-secondary/80 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="size-3.5" />
                      Refresh list
                    </button>
                  </div>
                ) : (
                  <>
                    <motion.div
                      layout
                      className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 py-1"
                    >
                      <AnimatePresence>
                        {displayedCatalogItems.map((item) => {
                          const isPicked = selectedSeeds.some((x) => x.id === item.id)
                          return (
                            <motion.button
                              layout
                              key={item.id}
                              type="button"
                              initial={{ opacity: 0, scale: 0.9 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.9 }}
                              transition={{ type: "spring", stiffness: 360, damping: 28 }}
                              onClick={() => handleToggleSeed(item)}
                              className={`group relative rounded-2xl overflow-hidden text-left border-2 transition-all cursor-pointer aspect-[4/4.3] ${
                                isPicked
                                  ? "border-foreground ring-2 ring-foreground/20 shadow-md"
                                  : "border-transparent hover:border-border"
                              }`}
                            >
                              <img
                                src={item.image}
                                alt={item.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                              />
                              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-black/10" />

                              <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-1">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/60 text-white backdrop-blur-xs">
                                  {item.badge}
                                </span>
                                {isPicked && (
                                  <span className="size-6 rounded-full bg-white text-black flex items-center justify-center shadow-md">
                                    <Check className="size-3.5" />
                                  </span>
                                )}
                              </div>

                              <div className="absolute bottom-2.5 left-2.5 right-2.5 text-white">
                                {item.spawnedFrom && (
                                  <div className="inline-flex items-center gap-1 px-2 py-0.5 mb-1 rounded-full bg-white/15 backdrop-blur-xs text-[10px] font-medium text-white/95 max-w-full truncate">
                                    <Sparkles className="size-2.5 shrink-0" />
                                    <span className="truncate">Near {item.spawnedFrom}</span>
                                  </div>
                                )}
                                <div className="text-sm font-bold leading-tight truncate">
                                  {item.title}
                                </div>
                                <div className="text-[11px] opacity-80 truncate">{item.subtitle}</div>
                              </div>
                            </motion.button>
                          )
                        })}
                      </AnimatePresence>
                    </motion.div>

                    <div className="flex items-center justify-center gap-3 pt-2">
                      {hasMore && (
                        <button
                          type="button"
                          onClick={handleLoadMore}
                          disabled={loadingMore}
                          className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs font-semibold bg-secondary text-foreground hover:bg-secondary/80 transition-colors cursor-pointer disabled:opacity-60"
                        >
                          {loadingMore ? (
                            <>
                              <Ribbon size={14} />
                              Loading more…
                            </>
                          ) : (
                            "Load more"
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleRefreshCatalog}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border border-border bg-card text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                      >
                        <RefreshCw className="size-3.5" />
                        Refresh
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Bottom Navigation Bar (Neutral Dots on Left + Back/Continue Pill Buttons on Right) */}
      <div className="w-full max-w-4xl mx-auto pt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5" aria-label={`Step ${step + 1} of ${totalSteps}`}>
            {Array.from({ length: totalSteps }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setDirection(idx > step ? 1 : -1)
                  setStep(idx)
                }}
                aria-label={`Go to step ${idx + 1}`}
                className={`h-2.5 rounded-full transition-all duration-300 cursor-pointer ${
                  idx === step
                    ? "w-2.5 bg-foreground"
                    : idx < step
                      ? "w-2.5 bg-foreground/45"
                      : "w-2.5 bg-foreground/15"
                }`}
              />
            ))}
          </div>

          {step === 4 && (
            <span className="text-xs font-semibold text-muted-foreground">
              {selectedSeeds.length} / 5 selected
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center justify-center gap-1.5 h-10 px-5 rounded-full border border-border bg-card text-xs sm:text-sm font-medium text-foreground hover:bg-secondary transition-colors cursor-pointer"
          >
            <ChevronLeft className="size-4" />
            Back
          </button>

          <button
            type="button"
            onClick={goNext}
            disabled={finishMutation.isPending}
            className="inline-flex items-center justify-center gap-2 h-10 px-6 rounded-full bg-foreground text-background hover:opacity-90 text-xs sm:text-sm font-medium transition-opacity cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed"
          >
            {step === totalSteps - 1 && finishMutation.isPending ? (
              <>
                <Ribbon size={15} />
                <span>Saving…</span>
              </>
            ) : (
              <>
                <span>{step === totalSteps - 1 ? "Finish" : "Continue"}</span>
                <ChevronRight className="size-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
