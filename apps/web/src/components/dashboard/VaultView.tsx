"use client"

import React, { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { AnimatePresence, motion } from "framer-motion"
import {
  ArrowUpRight,
  BookmarkPlus,
  Check,
  Hash,
  LayoutGrid,
  ListMusic,
  Network,
  Pause,
  Pin,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react"
import {
  buildTasteEdges,
  extractMediaFromRawInput,
  parseNaturalMoodSearch,
  type LibraryItem,
  type MoodFilterQuery,
  type TasteEdge,
} from "@media-graph/shared"
import { getFirebaseServices } from "@/lib/firebase"
import { useAuth } from "@/hooks/useAuth"
import { useAudioPlayer } from "@/components/player/AudioPlayerProvider"
import { useToast } from "@/components/ui/ToastProvider"
import { useQuery } from "@tanstack/react-query"
import type { ResolvedLink, ResolveFailureReason } from "@/app/api/resolve-link/route"
import {
  buildGhostNodes,
  buildSemanticEdges,
  ensureLibraryEmbeddings,
  layoutTasteGraph,
  type GhostGraphNode,
  type SemanticEdge,
} from "@/lib/tasteGraphEngine"
import { generateBridgeNote } from "@/lib/onDeviceNano"
import type { ForYouCacheBundle } from "@/lib/forYouCache"
import {
  removeLibraryItem,
  subscribeLibrary,
  subscribePlaylists,
  upsertLibraryItem,
  upsertPlaylist,
  type PlaylistTrack,
  type VaultPlaylist,
} from "@/lib/vaultStore"
import { updateUserProfile } from "@/lib/userProfile"
import { fetchItunesSongs } from "@/lib/itunesPreviewCache"
import Antigravity from "@/components/ui/Antigravity"
import AccordionGallery from "@/components/ui/AccordionGallery"
import DecayCard from "@/components/ui/DecayCard"
import GradualBlur from "@/components/ui/GradualBlur"
import Ribbon from "@/components/ui/ribbon"
import SwipeRow from "@/components/ui/SwipeRow"

export type { PlaylistTrack, VaultPlaylist }

export interface VaultViewProps {
  onNotify: (msg: string) => void
}

type CollectionTab = "all" | "watchlist" | "reading_list" | "playlists"

const DEFAULT_MUSIC_COVER =
  "https://is1-ssl.mzstatic.com/image/thumb/Music128/v4/99/3b/d1/993bd1fa-13ab-7898-6993-bc4da32be961/00724356364752.rgb.jpg/600x600bb.jpg"
const DEFAULT_MEDIA_COVER =
  "https://image.tmdb.org/t/p/w500/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg"

function formatDurationMs(ms?: number): string {
  if (!ms || !Number.isFinite(ms)) return "3:42"
  const totalSec = Math.round(ms / 1000)
  const mins = Math.floor(totalSec / 60)
  const secs = totalSec % 60
  return `${mins}:${secs.toString().padStart(2, "0")}`
}

const CAPTURE_FAILURE_COPY: Record<
  ResolveFailureReason,
  { title: (site: string) => string; description: (site: string) => string }
> = {
  invalid_url: {
    title: () => "That link doesn't look valid",
    description: () => "Check the URL and try again, or paste the title and creator instead.",
  },
  blocked_host: {
    title: () => "That link can't be opened",
    description: () => "Only public web links can be captured. Paste the title and creator instead.",
  },
  unsupported: {
    title: (site) => `This ${site} link isn't supported yet`,
    description: () => "Paste the title and creator instead and we'll extract the vibes and tags.",
  },
  unreachable: {
    title: (site) => `Couldn't reach ${site}`,
    description: () => "The site didn't respond or refused the request. Paste the title and creator instead.",
  },
  bot_blocked: {
    title: (site) => `${site} blocked the lookup`,
    description: () => "The site refused automated access. Paste the title and creator instead and we'll tag it.",
  },
  no_metadata: {
    title: (site) => `${site} didn't share any details`,
    description: () => "No readable title or artwork on that page. Paste the title and creator instead.",
  },
  not_found: {
    title: () => "Couldn't find that item",
    description: () => "The link may be region-locked or removed. Paste the title and creator instead.",
  },
}

export default function VaultView({ onNotify }: VaultViewProps) {
  const { user, profile, refreshProfile } = useAuth()
  const [library, setLibrary] = useState<LibraryItem[]>([])
  const [collectionTab, setCollectionTab] = useState<CollectionTab>("all")
  const [viewMode, setViewMode] = useState<"grid" | "graph">("grid")

  // Blurred Modals
  const [captureModalOpen, setCaptureModalOpen] = useState(false)
  const [moodModalOpen, setMoodModalOpen] = useState(false)
  const [inspectedItem, setInspectedItem] = useState<LibraryItem | null>(null)
  const [inspectedGhost, setInspectedGhost] = useState<GhostGraphNode | null>(null)
  const [bridgeNote, setBridgeNote] = useState<{ text: string; ai: boolean } | null>(null)

  // Smart Capture state
  const [captureInput, setCaptureInput] = useState("")
  const [capturing, setCapturing] = useState(false)

  // Mood Search state
  const [moodQuery, setMoodQuery] = useState("")
  const [parsedMood, setParsedMood] = useState<MoodFilterQuery | null>(null)
  const [searchingMood, setSearchingMood] = useState(false)

  // Inspector Note state
  const [editingNote, setEditingNote] = useState("")

  // Graph Hover Popover state
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null)

  // Playlists state (collections of songs)
  const [playlists, setPlaylists] = useState<VaultPlaylist[]>([])
  const [activePlaylist, setActivePlaylist] = useState<VaultPlaylist | null>(null)
  const [newPlaylistOpen, setNewPlaylistOpen] = useState(false)
  const [newPlaylistName, setNewPlaylistName] = useState("")
  const [newTrackTitle, setNewTrackTitle] = useState("")
  const [newTrackArtist, setNewTrackArtist] = useState("")
  const { toggleTrack, isActive } = useAudioPlayer()
  const { showToast } = useToast()
  const pinnedIds = profile?.pinnedItemIds ?? []
  const isInspectedPinned = inspectedItem ? pinnedIds.includes(inspectedItem.id) : false

  const handleTogglePin = async (item: LibraryItem) => {
    if (!user?.uid) return
    const next = pinnedIds.includes(item.id)
      ? pinnedIds.filter((id) => id !== item.id)
      : [...pinnedIds, item.id]
    await updateUserProfile(user.uid, { pinnedItemIds: next })
    await refreshProfile()
    showToast({
      title: pinnedIds.includes(item.id)
        ? `Unpinned "${item.title}"`
        : `Pinned "${item.title}" to your profile`,
    })
  }

  useEffect(() => {
    const unsubLib = subscribeLibrary(user?.uid, setLibrary)
    const unsubPl = subscribePlaylists(user?.uid, setPlaylists)
    return () => {
      unsubLib()
      unsubPl()
    }
  }, [user?.uid])

  const handleTogglePlayTrack = (track: PlaylistTrack) => {
    toggleTrack({
      id: track.id,
      title: track.title,
      artist: track.artist,
      coverUrl: track.coverUrl,
      duration: track.duration,
      previewUrl: track.previewUrl,
    })
  }

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newPlaylistName.trim()) return
    const created: VaultPlaylist = {
      id: "pl-" + Date.now(),
      name: newPlaylistName.trim(),
      description: "Custom cross-media soundtrack collection",
      vibeTag: "curated",
      tracks: [
        {
          id: "tr-" + Date.now(),
          title: "An Ending (Ascent)",
          artist: "Brian Eno",
          duration: "4:24",
          coverUrl: DEFAULT_MUSIC_COVER,
          previewUrl:
            "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/39/f0/83/39f083d2-f807-039c-936c-819ff0fbb225/mzaf_2664632352612945926.plus.aac.p.m4a",
        },
      ],
    }
    setPlaylists([created, ...playlists])
    void upsertPlaylist(user?.uid, created)
    setNewPlaylistName("")
    setNewPlaylistOpen(false)
    setActivePlaylist(created)
    onNotify(`Created playlist "${created.name}"`)
  }

  const handleAddTrackToPlaylist = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activePlaylist || !newTrackTitle.trim()) return

    const queryTitle = newTrackTitle.trim()
    const queryArtist = newTrackArtist.trim()
    let coverUrl = DEFAULT_MUSIC_COVER
    let duration = "3:42"
    let artist = queryArtist || "Featured Artist"
    let previewUrl: string | undefined

    const hits = await fetchItunesSongs(`${queryTitle} ${queryArtist}`.trim(), 1)
    const hit = hits[0]
    if (hit) {
      if (hit.artworkUrl100) coverUrl = hit.artworkUrl100.replace("100x100bb", "600x600bb")
      if (hit.artistName && !queryArtist) artist = hit.artistName
      if (hit.trackTimeMillis) duration = formatDurationMs(hit.trackTimeMillis)
      if (hit.previewUrl) previewUrl = hit.previewUrl
    }

    const track: PlaylistTrack = {
      id: "tr-" + Date.now(),
      title: queryTitle,
      artist,
      duration,
      coverUrl,
      previewUrl,
    }
    const updated = { ...activePlaylist, tracks: [...activePlaylist.tracks, track] }
    setPlaylists(playlists.map((p) => (p.id === updated.id ? updated : p)))
    void upsertPlaylist(user?.uid, updated)
    setActivePlaylist(updated)
    setNewTrackTitle("")
    setNewTrackArtist("")
    onNotify(`Added "${track.title}" to ${updated.name}`)
  }

  const handleRemoveTrack = (trackId: string) => {
    if (!activePlaylist) return
    const updated = {
      ...activePlaylist,
      tracks: activePlaylist.tracks.filter((t) => t.id !== trackId),
    }
    setPlaylists(playlists.map((p) => (p.id === updated.id ? updated : p)))
    void upsertPlaylist(user?.uid, updated)
    setActivePlaylist(updated)
  }

  const handleSmartCapture = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!captureInput.trim() || capturing) return
    setCapturing(true)
    try {
      const urlMatch = captureInput.match(/https?:\/\/[^\s]+/i)
      let resolved: ResolvedLink | null = null
      let slugHint: string | undefined
      let failReason: ResolveFailureReason | undefined
      if (urlMatch && (typeof navigator === "undefined" || navigator.onLine)) {
        try {
          const resolveRes = await fetch(
            `/api/resolve-link?url=${encodeURIComponent(urlMatch[0])}`,
          )
          if (resolveRes.ok) {
            const data = (await resolveRes.json()) as ResolvedLink
            if (data.resolved) resolved = data
            else {
              slugHint = data.slugHint
              failReason = data.reason
            }
          } else {
            const data = (await resolveRes.json().catch(() => null)) as ResolvedLink | null
            failReason = data?.reason ?? "unreachable"
          }
        } catch {
          failReason = "unreachable"
        }
      }

      if (urlMatch && !resolved) {
        const textBeyondUrl = captureInput.replace(/https?:\/\/[^\s]+/gi, "").trim()
        const usableWords = textBeyondUrl.split(/\s+/).filter((w) => w.length > 1).length
        if (!slugHint && usableWords < 3) {
          let site = "that site"
          try {
            site = new URL(urlMatch[0]).hostname.replace(/^www\./, "")
          } catch {}
          const copy =
            CAPTURE_FAILURE_COPY[failReason ?? "unreachable"] ??
            CAPTURE_FAILURE_COPY.unreachable
          showToast({
            title: copy.title(site),
            description: copy.description(site),
            variant: "destructive",
          })
          return
        }
      }

      if (resolved?.tracks && resolved.tracks.length > 1) {
        if (playlists.some((p) => p.name.toLowerCase() === resolved.title.toLowerCase())) {
          onNotify(`"${resolved.title}" is already in your playlists`)
          setCaptureInput("")
          setCaptureModalOpen(false)
          return
        }
        const now = Date.now()
        const imported: VaultPlaylist = {
          id: `pl-import-${now}`,
          name: resolved.title,
          description: resolved.description ?? `Imported from ${resolved.siteName}`,
          vibeTag: "imported",
          tracks: resolved.tracks.map((t, idx) => ({
            id: `tr-import-${now}-${idx}`,
            title: t.title,
            artist: t.artist,
            duration: formatDurationMs(t.durationMs),
            coverUrl: resolved.image ?? DEFAULT_MUSIC_COVER,
            previewUrl: t.previewUrl,
          })),
        }
        setPlaylists([imported, ...playlists])
        void upsertPlaylist(user?.uid, imported)
        setCaptureInput("")
        setCaptureModalOpen(false)
        onNotify(`Imported ${imported.tracks.length} tracks from "${imported.name}"`)
        return
      }

      const llmInput = resolved
        ? `${resolved.title}${resolved.creator ? ` by ${resolved.creator}` : ""} (${resolved.siteName})${resolved.description ? ` - ${resolved.description}` : ""}`
        : slugHint
          ? `${captureInput} (title hint from link: ${slugHint})`
          : captureInput
      const { app } = getFirebaseServices()
      const res = await extractMediaFromRawInput(llmInput, app, "prefer_on_device")

      const mediaType = resolved?.mediaTypeHint ?? res.data.mediaType
      const resolvedTitle = resolved?.title ?? ""
      const title =
        resolvedTitle && resolvedTitle.length <= 60
          ? resolvedTitle
          : res.data.title || resolvedTitle
      let creator = resolved?.creator ?? res.data.creator

      let coverUrl = resolved?.image ?? DEFAULT_MEDIA_COVER
      let canonicalId = `${mediaType}:${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`

      if (typeof navigator === "undefined" || navigator.onLine) {
        try {
          const enrichRes = await fetch(
            `/api/enrich?title=${encodeURIComponent(title)}&mediaType=${encodeURIComponent(mediaType)}`,
          )
          if (enrichRes.ok) {
            const enriched = (await enrichRes.json()) as {
              coverUrl?: string
              canonicalId?: string
              creator?: string
            }
            if (!resolved?.image && enriched.coverUrl) coverUrl = enriched.coverUrl
            if (enriched.canonicalId) canonicalId = enriched.canonicalId
            if (!resolved?.creator && enriched.creator) creator = enriched.creator
          }
        } catch {
          // Offline fallback cover
        }
      }

      const newItem: LibraryItem = {
        ...res.data,
        title,
        creator,
        mediaType,
        id: "item-" + Date.now(),
        canonicalId,
        coverUrl,
        curatorNote: resolved
          ? `Captured from ${resolved.siteName}`
          : "Saved to personal Taste Vault",
        inferenceSource: res.telemetry.source,
        latencyMs: res.telemetry.latencyMs,
        createdAt: Date.now(),
      }
      setLibrary([newItem, ...library])
      void upsertLibraryItem(user?.uid, newItem)
      setCaptureInput("")
      setCaptureModalOpen(false)
      onNotify(`Saved "${newItem.title}" to your vault`)
    } finally {
      setCapturing(false)
    }
  }

  const handleMoodSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!moodQuery.trim()) {
      setParsedMood(null)
      setMoodModalOpen(false)
      return
    }
    setSearchingMood(true)
    try {
      const { app } = getFirebaseServices()
      const res = await parseNaturalMoodSearch(moodQuery, app, "prefer_on_device")
      setParsedMood(res.data)
      setMoodModalOpen(false)
      onNotify(res.data.summaryInterpretation)
    } finally {
      setSearchingMood(false)
    }
  }

  const handleSaveNote = () => {
    if (!inspectedItem) return
    const updated = { ...inspectedItem, curatorNote: editingNote }
    setLibrary(library.map((item) => (item.id === inspectedItem.id ? updated : item)))
    void upsertLibraryItem(user?.uid, updated)
    setInspectedItem(updated)
    onNotify("Curator note updated")
  }

  const handleDeleteItem = (id: string, title: string) => {
    setLibrary(library.filter((x) => x.id !== id))
    void removeLibraryItem(user?.uid, id)
    setInspectedItem(null)
    onNotify(`Removed "${title}" from My Vault`)
  }

  const uid = user?.uid ?? "guest"
  const { data: forYouBundle } = useQuery<ForYouCacheBundle | null>({
    queryKey: ["for-you", uid],
    queryFn: () => null,
    enabled: false,
    staleTime: Infinity,
  })

  const tagEdges = useMemo(() => buildTasteEdges(library), [library])
  const [semanticGraph, setSemanticGraph] = useState<{
    edges: SemanticEdge[]
    ghosts: GhostGraphNode[]
  } | null>(null)
  const [graphReady, setGraphReady] = useState(false)
  const [embedProgress, setEmbedProgress] = useState<{ done: number; total: number } | null>(
    null,
  )

  useEffect(() => {
    let active = true
    const recs = forYouBundle?.items ?? []
    void (async () => {
      const embeddings = await ensureLibraryEmbeddings(library, (done, total) => {
        if (active) setEmbedProgress({ done, total })
      })
      if (!active) return
      const semanticEdges = buildSemanticEdges(library, embeddings)
      const ghosts = await buildGhostNodes(recs, library, embeddings)
      if (!active) return
      setSemanticGraph({ edges: semanticEdges, ghosts })
      setGraphReady(true)
    })()
    return () => {
      active = false
    }
  }, [library, forYouBundle])

  const edges: Array<TasteEdge | SemanticEdge> = semanticGraph?.edges ?? tagEdges

  const filteredItems = useMemo(() => {
    const byTab = (item: LibraryItem) => {
      if (collectionTab === "watchlist" && item.mediaType !== "movie") return false
      if (collectionTab === "reading_list" && item.mediaType !== "book") return false
      if (collectionTab === "playlists" && item.mediaType !== "music") return false
      return true
    }

    if (!parsedMood) return library.filter(byTab)

    const allTypes = parsedMood.targetMediaTypes.length >= 3
    const norm = (s: string) => s.toLowerCase().replace(/[-_]/g, " ")
    const queryKeywords = norm(moodQuery)
      .split(/[^a-z]+/)
      .filter((w) => w.length > 3)

    const scored = library.filter(byTab).map((item) => {
      if (!allTypes && !parsedMood.targetMediaTypes.includes(item.mediaType)) {
        return { item, score: -1 }
      }
      const haystack = norm(
        `${item.title} ${item.creator} ${item.moodSummary} ${item.curatorNote} ${item.vibeTags.join(" ")}`,
      )
      if (parsedMood.excludedElements.some((x) => x && haystack.includes(norm(x)))) {
        return { item, score: -1 }
      }
      let score = 0
      for (const vibe of parsedMood.requiredVibes) {
        const v = norm(vibe)
        if (item.vibeTags.some((t) => norm(t).includes(v) || v.includes(norm(t)))) {
          score += 2
        } else if (haystack.includes(v)) {
          score += 1
        }
      }
      if (parsedMood.pacingPreference && item.pacing === parsedMood.pacingPreference) {
        score += 1
      }
      for (const kw of queryKeywords) {
        if (haystack.includes(kw)) score += 1
      }
      return { item, score }
    })

    const matched = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score)
    if (matched.length > 0) return matched.map((s) => s.item)
    return library.filter(
      (item) =>
        byTab(item) && (allTypes || parsedMood.targetMediaTypes.includes(item.mediaType)),
    )
  }, [library, collectionTab, parsedMood, moodQuery])

  // Ghost (AI-recommended) nodes attach to visible library items only
  const ghosts = useMemo(() => {
    const visible = new Set(filteredItems.map((i) => i.id))
    return (semanticGraph?.ghosts ?? []).filter((g) =>
      g.attachTo.some((a) => visible.has(a.itemId)),
    )
  }, [semanticGraph, filteredItems])

  const ghostEdges = useMemo(
    () =>
      ghosts.flatMap((g) =>
        g.attachTo.map((a) => ({
          id: `${g.id}__${a.itemId}`,
          sourceId: g.id,
          targetId: a.itemId,
          sharedVibes: [] as string[],
          similarity: a.similarity,
          weight: a.similarity,
        })),
      ),
    [ghosts],
  )

  // Force-directed layout: position encodes relatedness, stable per node set
  const graphNodes = useMemo(() => {
    const ids = [...filteredItems.map((i) => i.id), ...ghosts.map((g) => g.id)]
    return layoutTasteGraph(ids, [...edges, ...ghostEdges])
  }, [filteredItems, ghosts, edges, ghostEdges])

  const nodeDegree = useMemo(() => {
    const deg = new Map<string, number>()
    for (const e of [...edges, ...ghostEdges]) {
      deg.set(e.sourceId, (deg.get(e.sourceId) ?? 0) + 1)
      deg.set(e.targetId, (deg.get(e.targetId) ?? 0) + 1)
    }
    return deg
  }, [edges, ghostEdges])

  const inspectedBridges = useMemo(() => {
    if (!inspectedItem) return []
    return edges
      .filter((e) => e.sourceId === inspectedItem.id || e.targetId === inspectedItem.id)
      .slice(0, 3)
      .map((edge) => {
        const otherId = edge.sourceId === inspectedItem.id ? edge.targetId : edge.sourceId
        const other = library.find((x) => x.id === otherId)
        return other ? { edge, other } : null
      })
      .filter(Boolean) as Array<{ edge: (typeof edges)[number]; other: LibraryItem }>
  }, [inspectedItem, edges, library])

  useEffect(() => {
    const top = inspectedBridges[0]
    if (!inspectedItem || !top) {
      setBridgeNote(null)
      return
    }
    const similarity = "similarity" in top.edge ? top.edge.similarity : 0.6
    const fallback =
      top.edge.sharedVibes.length > 0
        ? `Connected by ${top.edge.sharedVibes
            .slice(0, 3)
            .map((v) => `#${v}`)
            .join(" ")}`
        : `Atmospheric match - ${Math.round(similarity * 100)}% wavelength overlap`
    setBridgeNote({ text: fallback, ai: false })
    let active = true
    void generateBridgeNote({
      aTitle: inspectedItem.title,
      aCreator: inspectedItem.creator,
      aType: inspectedItem.mediaType,
      bTitle: top.other.title,
      bCreator: top.other.creator,
      bType: top.other.mediaType,
      sharedVibes: top.edge.sharedVibes,
    }).then((note) => {
      if (active && note) setBridgeNote({ text: note, ai: true })
    })
    return () => {
      active = false
    }
  }, [inspectedItem, inspectedBridges])

  const handleAddGhostToVault = (ghost: GhostGraphNode) => {
    const rec = ghost.rec
    const item: LibraryItem = {
      id: `vault-${rec.id}`,
      canonicalId: rec.id,
      title: rec.title,
      creator: rec.creatorName,
      mediaType: rec.mediaType,
      coverUrl: rec.heroImage,
      vibeTags: [rec.eyebrow.toLowerCase(), "for-you"],
      moodSummary: rec.synopsis,
      curatorNote: rec.matchReason,
      pacing: "measured",
      inferenceSource: "cloud",
      createdAt: Date.now(),
    }
    setLibrary([item, ...library])
    void upsertLibraryItem(user?.uid, item)
    setInspectedGhost(null)
    onNotify(`Added "${rec.title}" to your Vault`)
  }

  return (
    <div className="w-full flex flex-col gap-5 pb-6">
      {/* ================================================================= */}
      {/* MINIMALIST HEADER: COLLECTIONS ON LEFT, CLEAN ACTIONS ON RIGHT    */}
      {/* ================================================================= */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        {/* Collection Tabs: All Saved, Watchlist, Reading List, Playlists */}
        <div className="flex items-center gap-1.5 overflow-x-auto touch-pan-x max-w-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {(
            [
              { id: "all", label: "All Saved" },
              { id: "watchlist", label: "Watchlist" },
              { id: "reading_list", label: "Reading List" },
              { id: "playlists", label: "Playlists" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCollectionTab(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                collectionTab === tab.id
                  ? "bg-foreground text-background"
                  : "bg-foreground/6 text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}

          {parsedMood && (
            <button
              type="button"
              onClick={() => {
                setParsedMood(null)
                setMoodQuery("")
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-secondary text-foreground text-xs font-medium cursor-pointer"
            >
              <span>Mood Active</span>
              <X className="size-3" />
            </button>
          )}
        </div>

        {/* Clean Action Triggers (Modals + Grid/Graph Switch) */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMoodModalOpen(true)}
            aria-label="Mood Search"
            className="h-8.5 px-3.5 rounded-full border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Search className="size-3.5" />
            <span className="hidden sm:inline">Mood Search</span>
          </button>

          <button
            type="button"
            onClick={() =>
              collectionTab === "playlists"
                ? setNewPlaylistOpen(true)
                : setCaptureModalOpen(true)
            }
            className="h-8.5 px-3.5 rounded-full bg-foreground text-background text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Plus className="size-3.5" />
            <span>{collectionTab === "playlists" ? "New Playlist" : "Capture"}</span>
          </button>

          <div className="inline-flex rounded-full bg-secondary p-0.5 border border-border">
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Gallery Grid View"
              className={`size-7.5 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                viewMode === "grid"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <LayoutGrid className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("graph")}
              aria-label="Taste Graph View"
              className={`size-7.5 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                viewMode === "graph"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Network className="size-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* ================================================================= */}
      {/* MAIN CANVAS: PLAYLISTS, GALLERY GRID, OR SPHERICAL GRAPH          */}
      {/* ================================================================= */}
      {viewMode === "grid" && collectionTab === "playlists" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {playlists.map((pl) => {
            const galleryItems = pl.tracks.slice(0, 4).map((tr) => ({
              image: tr.coverUrl,
              label: tr.title,
              alt: tr.title,
            }))
            return (
              <motion.div
                layout
                key={pl.id}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="group relative h-[440px] rounded-[28px] overflow-hidden bg-zinc-950 shadow-md"
              >
                {/* Full-bleed AccordionGallery (zero whitespace) */}
                <div className="absolute inset-0">
                  <AccordionGallery
                    items={galleryItems}
                    defaultIndex={0}
                    height={340}
                    gap={6}
                    radius={14}
                    expandRatio={0.56}
                    trigger="hover"
                    showLabels={false}
                    grayscale={true}
                  />
                </div>

                {/* GradualBlur at bottom for crisp text legibility */}
                <GradualBlur
                  position="bottom"
                  height="11.5rem"
                  strength={2.6}
                  layers={8}
                  curve="bezier"
                  tint="rgba(10, 10, 14, 0.85)"
                  zIndex={4}
                />

                {/* Top Track Count Pill */}
                <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between z-10 pointer-events-none">
                  <span className="px-2.5 py-1 rounded-full bg-black/60 text-white text-[10px] font-bold uppercase tracking-wider backdrop-blur-md border border-white/15">
                    {pl.tracks.length} {pl.tracks.length === 1 ? "Track" : "Tracks"}
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-black/50 text-white/85 text-[10px] font-medium backdrop-blur-md">
                    #{pl.vibeTag}
                  </span>
                </div>

                {/* Bottom Overlaid Playlist Info & Actions */}
                <div className="absolute inset-x-4 bottom-4 z-10 text-white flex flex-col gap-2.5">
                  <div>
                    <h3 className="text-lg font-semibold leading-tight">{pl.name}</h3>
                    <p className="text-xs text-white/80 mt-0.5 line-clamp-1">{pl.description}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setActivePlaylist(pl)}
                      className="h-8.5 px-3.5 rounded-full bg-white text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer"
                    >
                      <Play className="size-3.5 fill-zinc-950" />
                      <span>Open Tracks</span>
                    </button>

                    <Link
                      href={`/playlists/${pl.id}`}
                      className="h-8.5 px-3.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-medium inline-flex items-center gap-1 backdrop-blur-md border border-white/15 transition-colors"
                    >
                      <span>View Full Playlist</span>
                      <ArrowUpRight className="size-3.5" />
                    </Link>
                  </div>
                </div>
              </motion.div>
            )
          })}
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          <AnimatePresence>
            {filteredItems.map((item) => (
              <motion.button
                layout
                key={item.id}
                type="button"
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.94 }}
                transition={{ duration: 0.22 }}
                onClick={() => {
                  setInspectedItem(item)
                  setEditingNote(item.curatorNote)
                }}
                className="group relative aspect-[3/4] rounded-[24px] overflow-hidden cursor-pointer text-left shadow-sm hover:shadow-md transition-shadow"
              >
                <img
                  src={item.coverUrl}
                  alt={item.title}
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <GradualBlur
                  position="bottom"
                  height="7.5rem"
                  strength={2.2}
                  layers={8}
                  curve="bezier"
                  tint="rgba(10, 10, 14, 0.82)"
                  zIndex={2}
                />

                <div className="absolute top-3 left-3 z-10">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/55 text-white backdrop-blur-md">
                    {item.mediaType}
                  </span>
                </div>

                <div className="absolute inset-x-3.5 bottom-3.5 text-white z-10">
                  <h3 className="text-sm sm:text-base font-semibold leading-tight truncate">
                    {item.title}
                  </h3>
                  <p className="text-xs text-white/75 truncate mt-0.5">{item.creator}</p>
                </div>
              </motion.button>
            ))}
          </AnimatePresence>
        </div>
      ) : (
        /* ================================================================= */
        /* SPHERICAL GRAPH VIEW WITH ANTIGRAVITY FIELD + HOVER POPOVERS      */
        /* ================================================================= */
        <div className="relative rounded-[28px] overflow-visible h-[520px] sm:h-[580px] w-full">
          {/* Interactive WebGL2 Antigravity Particle Field Background */}
          <div className="absolute inset-0 rounded-[28px] overflow-hidden pointer-events-none opacity-65">
            <Antigravity
              colors={["#5227FF", "#FF9FFC", "#B497CF"]}
              count={1100}
              magnetRadius={8}
              ringRadius={6}
              particleSize={0.85}
              ambient={0.22}
              autoAnimate={true}
              lightMode={
                typeof document !== "undefined"
                  ? !document.documentElement.classList.contains("dark")
                  : false
              }
            />
          </div>

          <AnimatePresence mode="wait">
            {!graphReady ? (
              <motion.div
                key="graph-loader"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.35 } }}
                className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3"
              >
                <Ribbon size={28} />
                <div className="text-xs font-medium text-muted-foreground">
                  Mapping your taste graph...
                </div>
                {embedProgress && embedProgress.total > 0 && (
                  <div className="text-[10px] text-muted-foreground/70 tabular-nums">
                    Embedding {embedProgress.done} of {embedProgress.total} items
                  </div>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="graph-content"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.55 } }}
                className="absolute inset-0"
              >
          {/* Connecting Taste Edge Lines */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none">
            {edges.map((edge) => {
              const a = graphNodes.get(edge.sourceId)
              const b = graphNodes.get(edge.targetId)
              if (!a || !b) return null
              const isHighlighted =
                hoveredNodeId === edge.sourceId || hoveredNodeId === edge.targetId
              return (
                <line
                  key={edge.id}
                  x1={`${a.x}%`}
                  y1={`${a.y}%`}
                  x2={`${b.x}%`}
                  y2={`${b.y}%`}
                  stroke="currentColor"
                  className={
                    isHighlighted ? "text-foreground/75" : "text-foreground/15"
                  }
                  strokeWidth={isHighlighted ? 2 : 1}
                />
              )
            })}
            {ghostEdges.map((edge) => {
              const a = graphNodes.get(edge.sourceId)
              const b = graphNodes.get(edge.targetId)
              if (!a || !b) return null
              const isHighlighted =
                hoveredNodeId === edge.sourceId || hoveredNodeId === edge.targetId
              return (
                <line
                  key={edge.id}
                  x1={`${a.x}%`}
                  y1={`${a.y}%`}
                  x2={`${b.x}%`}
                  y2={`${b.y}%`}
                  stroke="currentColor"
                  strokeDasharray="5 5"
                  className={
                    isHighlighted ? "text-[#10b981]/80" : "text-[#10b981]/25"
                  }
                  strokeWidth={isHighlighted ? 2 : 1.2}
                />
              )
            })}
          </svg>

          {/* Spherical Nodes (No text shown by default — animated popover on hover) */}
          {filteredItems.map((item) => {
            const pos = graphNodes.get(item.id)
            if (!pos) return null
            const isHovered = hoveredNodeId === item.id
            const placeBelow = pos.y < 38
            const alignClass =
              pos.x < 22
                ? "left-0 translate-x-0"
                : pos.x > 78
                  ? "right-0 left-auto translate-x-0"
                  : "left-1/2 -translate-x-1/2"
            return (
              <div
                key={item.id}
                style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                  isHovered ? "z-30" : "z-10"
                }`}
                onMouseEnter={() => setHoveredNodeId(item.id)}
                onMouseLeave={() => setHoveredNodeId((prev) => (prev === item.id ? null : prev))}
              >
                {/* Animated DecayCard Hover Popover (auto-flips below top nodes so it never cuts off) */}
                <AnimatePresence>
                  {isHovered && (
                    <motion.div
                      initial={{ opacity: 0, y: placeBelow ? -10 : 10, scale: 0.9 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: placeBelow ? -6 : 6, scale: 0.9 }}
                      transition={{ type: "spring", stiffness: 420, damping: 28 }}
                      className={`pointer-events-none absolute ${
                        placeBelow ? "top-full mt-3" : "bottom-full mb-3"
                      } ${alignClass}`}
                    >
                      <DecayCard
                        image={item.coverUrl}
                        width={210}
                        height={260}
                        intensity={0.45}
                        sensitivity={0.5}
                        hoverDecay={0.08}
                        recovery={0.6}
                        idle={0.35}
                        grain={0.25}
                        detail={5}
                        pattern={4}
                        travel={24}
                        tilt={7}
                        scope="window"
                        radius={20}
                      >
                        <div className="drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                          <div className="text-[9.5px] font-bold uppercase tracking-wider text-white/80">
                            {item.mediaType}
                          </div>
                          <div className="text-sm font-semibold leading-tight mt-0.5 truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-white/85 truncate">{item.creator}</div>
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {item.vibeTags.slice(0, 2).map((tag) => (
                              <span
                                key={tag}
                                className="px-1.5 py-0.5 rounded-md bg-black/45 text-[9.5px] text-white backdrop-blur-xs"
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                        </div>
                      </DecayCard>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Spherical Media Orb (size scales with connection count) */}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.18 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    setInspectedItem(item)
                    setEditingNote(item.curatorNote)
                  }}
                  aria-label={item.title}
                  style={{
                    width: 46 + Math.min(nodeDegree.get(item.id) ?? 0, 6) * 5,
                    height: 46 + Math.min(nodeDegree.get(item.id) ?? 0, 6) * 5,
                  }}
                  className={`rounded-full overflow-hidden border-2 shadow-lg cursor-pointer transition-shadow ${
                    isHovered
                      ? "border-foreground ring-4 ring-foreground/20"
                      : "border-background"
                  }`}
                >
                  <img
                    src={item.coverUrl}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                </motion.button>
              </div>
            )
          })}

          {/* Ghost Nodes: AI recommendations attached to your taste */}
          {ghosts.map((ghost) => {
            const pos = graphNodes.get(ghost.id)
            if (!pos) return null
            const isHovered = hoveredNodeId === ghost.id
            const placeBelow = pos.y < 38
            const alignClass =
              pos.x < 22
                ? "left-0 translate-x-0"
                : pos.x > 78
                  ? "right-0 left-auto translate-x-0"
                  : "left-1/2 -translate-x-1/2"
            return (
              <div
                key={ghost.id}
                style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                  isHovered ? "z-30" : "z-10"
                }`}
                onMouseEnter={() => setHoveredNodeId(ghost.id)}
                onMouseLeave={() => setHoveredNodeId((prev) => (prev === ghost.id ? null : prev))}
              >
                <AnimatePresence>
                  {isHovered && (
                    <motion.div
                      initial={{ opacity: 0, y: placeBelow ? -10 : 10, scale: 0.9 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: placeBelow ? -6 : 6, scale: 0.9 }}
                      transition={{ type: "spring", stiffness: 420, damping: 28 }}
                      className={`pointer-events-none absolute ${
                        placeBelow ? "top-full mt-3" : "bottom-full mb-3"
                      } ${alignClass}`}
                    >
                      <div className="w-52 rounded-2xl border border-[#10b981]/40 bg-card/95 backdrop-blur-xl p-3 shadow-2xl">
                        <div className="flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-wider text-[#10b981]">
                          <Sparkles className="size-3" />
                          <span>For You Discovery</span>
                        </div>
                        <div className="text-sm font-semibold leading-tight mt-1 truncate">
                          {ghost.rec.title}
                        </div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {ghost.rec.creatorName}
                        </div>
                        <div className="text-[10.5px] text-muted-foreground mt-1.5 line-clamp-2">
                          {ghost.rec.matchReason}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <motion.button
                  type="button"
                  whileHover={{ scale: 1.18 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => setInspectedGhost(ghost)}
                  aria-label={`Discover ${ghost.rec.title}`}
                  className={`size-12 rounded-full overflow-hidden border-2 border-dashed shadow-lg cursor-pointer opacity-85 transition-opacity hover:opacity-100 ${
                    isHovered ? "border-[#10b981] ring-4 ring-[#10b981]/20" : "border-[#10b981]/60"
                  }`}
                >
                  <img
                    src={ghost.rec.heroImage}
                    alt={ghost.rec.title}
                    className="w-full h-full object-cover"
                  />
                </motion.button>
              </div>
            )
          })}

          {/* Legend: what links mean and why some nodes stand alone */}
          <div className="absolute bottom-3 left-4 right-4 z-20 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-muted-foreground/80 pointer-events-none">
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-4 h-px bg-foreground/40" />
              Resonance link
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block w-4 border-t border-dashed border-[#10b981]/70" />
              For You discovery
            </span>
            <span className="hidden sm:inline">
              Nodes link when mood, pacing and atmosphere genuinely overlap - solo nodes are one-of-a-kind in your vault so far
            </span>
          </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* ================================================================= */}
      {/* GHOST DISCOVERY INSPECTOR: AI RECOMMENDATION PREVIEW              */}
      {/* ================================================================= */}
      <AnimatePresence>
        {inspectedGhost && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-md"
            onClick={() => setInspectedGhost(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-[28px] border border-border bg-card p-6 shadow-2xl"
            >
              <div className="flex items-start gap-4">
                <img
                  src={inspectedGhost.rec.heroImage}
                  alt={inspectedGhost.rec.title}
                  className="size-24 rounded-2xl object-cover border-2 border-dashed border-[#10b981]/60"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#10b981]">
                    <Sparkles className="size-3" />
                    <span>For You Discovery · {inspectedGhost.rec.mediaType}</span>
                  </div>
                  <h2 className="text-lg font-semibold leading-tight mt-1">
                    {inspectedGhost.rec.title}
                  </h2>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">
                    {inspectedGhost.rec.creatorName}
                  </p>
                  <div className="flex items-center gap-1.5 mt-2">
                    <span className="px-2 py-0.5 rounded-full bg-[#10b981]/15 text-[#10b981] text-[10px] font-bold">
                      {inspectedGhost.rec.aiMatchPercent}% Match
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      sits near{" "}
                      {inspectedGhost.attachTo
                        .map((a) => library.find((i) => i.id === a.itemId)?.title)
                        .filter(Boolean)
                        .slice(0, 2)
                        .map((t) => `"${t}"`)
                        .join(" and ")}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedGhost(null)}
                  className="size-8 rounded-full hover:bg-secondary flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="size-4" />
                </button>
              </div>

              <p className="text-xs text-muted-foreground leading-relaxed mt-4">
                {inspectedGhost.rec.matchReason}
              </p>

              <button
                type="button"
                onClick={() => handleAddGhostToVault(inspectedGhost)}
                className="mt-5 w-full h-10 rounded-full bg-foreground text-background text-xs font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
              >
                <BookmarkPlus className="size-4" />
                <span>Add to My Vault</span>
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* BLURRED MODAL 1: UNIVERSAL SMART CAPTURE                          */}
      {/* ================================================================= */}
      <AnimatePresence>
        {captureModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-md"
            onClick={() => setCaptureModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-[28px] border border-border bg-card p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <BookmarkPlus className="size-4 text-foreground" />
                  <h2 className="text-base font-semibold text-foreground">Save to My Vault</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setCaptureModalOpen(false)}
                  className="size-8 rounded-full hover:bg-secondary flex items-center justify-center cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleSmartCapture} className="space-y-4">
                <textarea
                  value={captureInput}
                  onChange={(e) => setCaptureInput(e.target.value)}
                  rows={3}
                  autoFocus
                  placeholder="Paste any link (Spotify, Apple Music, Goodreads, IMDb, YouTube...), caption, or recommendation..."
                  className="w-full rounded-2xl border border-border bg-background p-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setCaptureModalOpen(false)}
                    className="h-9 px-4 rounded-full border border-border text-xs font-medium cursor-pointer hover:bg-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={capturing || !captureInput.trim()}
                    className="h-9 px-5 rounded-full bg-foreground text-background text-xs font-semibold cursor-pointer disabled:opacity-45"
                  >
                    {capturing ? "Saving..." : "Save to Vault"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* BLURRED MODAL 2: BEYOND-GENRE MOOD SEARCH                         */}
      {/* ================================================================= */}
      <AnimatePresence>
        {moodModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-md"
            onClick={() => setMoodModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-[28px] border border-border bg-card p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-4 text-foreground" />
                  <h2 className="text-base font-semibold text-foreground">Beyond-Genre Mood Search</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setMoodModalOpen(false)}
                  className="size-8 rounded-full hover:bg-secondary flex items-center justify-center cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              <form onSubmit={handleMoodSearch} className="space-y-4">
                <input
                  type="text"
                  value={moodQuery}
                  onChange={(e) => setMoodQuery(e.target.value)}
                  autoFocus
                  placeholder="e.g. comforting rainy mystery with analog warmth and no jump scares"
                  className="w-full h-11 rounded-2xl border border-border bg-background px-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMoodQuery("")
                      setParsedMood(null)
                      setMoodModalOpen(false)
                    }}
                    className="h-9 px-4 rounded-full border border-border text-xs font-medium cursor-pointer hover:bg-secondary"
                  >
                    Clear
                  </button>
                  <button
                    type="submit"
                    disabled={searchingMood}
                    className="h-9 px-5 rounded-full bg-foreground text-background text-xs font-semibold cursor-pointer"
                  >
                    {searchingMood ? "Filtering..." : "Apply Mood Filter"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* BLURRED MODAL 3: ITEM INSPECTOR & CURATOR NOTE                    */}
      {/* ================================================================= */}
      <AnimatePresence>
        {inspectedItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-md"
            onClick={() => setInspectedItem(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl rounded-[28px] border border-border bg-card overflow-hidden shadow-2xl grid grid-cols-1 sm:grid-cols-12"
            >
              <div className="sm:col-span-5 relative min-h-[200px]">
                <img
                  src={inspectedItem.coverUrl}
                  alt={inspectedItem.title}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              </div>

              <div className="sm:col-span-7 p-5 flex flex-col gap-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      {inspectedItem.mediaType}
                    </span>
                    <h2 className="text-lg font-semibold text-foreground leading-tight">
                      {inspectedItem.title}
                    </h2>
                    <p className="text-xs text-muted-foreground">{inspectedItem.creator}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleTogglePin(inspectedItem)}
                      aria-label={isInspectedPinned ? "Unpin from profile" : "Pin to profile"}
                      title={isInspectedPinned ? "Unpin from profile" : "Pin to profile"}
                      className={`size-8 rounded-full hover:bg-secondary flex items-center justify-center cursor-pointer ${
                        isInspectedPinned ? "text-[#10b981]" : "text-muted-foreground"
                      }`}
                    >
                      <Pin className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteItem(inspectedItem.id, inspectedItem.title)}
                      aria-label="Delete item"
                      className="size-8 rounded-full hover:bg-secondary flex items-center justify-center text-muted-foreground hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectedItem(null)}
                      aria-label="Close"
                      className="size-8 rounded-full hover:bg-secondary flex items-center justify-center cursor-pointer"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-foreground/85 leading-relaxed">
                  {inspectedItem.moodSummary}
                </p>

                <div>
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Curator Note
                  </label>
                  <div className="flex gap-2 mt-1">
                    <input
                      type="text"
                      value={editingNote}
                      onChange={(e) => setEditingNote(e.target.value)}
                      className="flex-1 h-8.5 rounded-xl border border-border bg-background px-3 text-xs focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleSaveNote}
                      className="size-8.5 rounded-xl bg-foreground text-background flex items-center justify-center cursor-pointer shrink-0"
                      aria-label="Save note"
                    >
                      <Check className="size-3.5" />
                    </button>
                  </div>
                </div>

                {inspectedBridges.length > 0 && (
                  <div className="pt-2 border-t border-border">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                      Connected Bridges
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {inspectedBridges.map(({ edge, other }) => (
                        <button
                          key={edge.id}
                          type="button"
                          onClick={() => {
                            setInspectedItem(other)
                            setEditingNote(other.curatorNote)
                          }}
                          className="px-2.5 py-1 rounded-full bg-secondary hover:bg-foreground hover:text-background text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          {other.title}
                        </button>
                      ))}
                    </div>
                    {bridgeNote && (
                      <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground leading-relaxed mt-2.5">
                        {bridgeNote.ai ? (
                          <Sparkles className="size-3 shrink-0 mt-0.5 text-[#10b981]" />
                        ) : (
                          <Hash className="size-3 shrink-0 mt-0.5 text-muted-foreground" />
                        )}
                        <span>{bridgeNote.text}</span>
                      </p>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* ================================================================= */}
      {/* BLURRED MODAL 4: PLAYLIST TRACKLIST & EXPORT                      */}
      {/* ================================================================= */}
      <AnimatePresence>
        {activePlaylist && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-md"
            onClick={() => setActivePlaylist(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl rounded-[28px] border border-border bg-card p-6 shadow-2xl flex flex-col gap-4 max-h-[85vh]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">
                    <ListMusic className="size-3.5" />
                    <span>Playlist • {activePlaylist.tracks.length} Tracks</span>
                  </div>
                  <h2 className="text-xl font-semibold text-foreground mt-1">
                    {activePlaylist.name}
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {activePlaylist.description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePlaylist(null)}
                  className="size-8 rounded-full hover:bg-secondary flex items-center justify-center cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              {/* Swipable Song List */}
              <div className="flex-1 overflow-y-auto pr-1">
                {activePlaylist.tracks.map((tr, idx) => {
                  const isTrackPlaying = isActive(tr.id)
                  const isDark =
                    typeof document !== "undefined" &&
                    document.documentElement.classList.contains("dark")
                  return (
                    <SwipeRow
                      key={tr.id}
                      height={62}
                      radius={16}
                      rowColor={isDark ? "#202024" : "#f4f4f2"}
                      textColor={isDark ? "#f4f4f2" : "#141414"}
                      drawerColor={isDark ? "#2f2f35" : "#e4e4e2"}
                      actionColor="#e5484d"
                      style={{ marginBottom: 8 }}
                      actions={[
                        {
                          id: "delete",
                          label: "Remove",
                          icon: <Trash2 className="size-4" />,
                          dismiss: true,
                        },
                      ]}
                      onCommit={() => handleRemoveTrack(tr.id)}
                    >
                      <div className="w-full flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-4 text-center text-xs font-medium opacity-60">
                            {idx + 1}
                          </span>
                          <img
                            src={tr.coverUrl}
                            alt={tr.title}
                            className="size-10 rounded-xl object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold truncate">{tr.title}</div>
                            <div className="text-xs opacity-70 truncate">{tr.artist}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="text-xs opacity-65">{tr.duration}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleTogglePlayTrack(tr)
                            }}
                            className="size-8 rounded-full bg-foreground text-background flex items-center justify-center cursor-pointer"
                            aria-label={isTrackPlaying ? "Pause" : "Play"}
                          >
                            {isTrackPlaying ? (
                              <Pause className="size-3.5" />
                            ) : (
                              <Play className="size-3.5 ml-0.5" />
                            )}
                          </button>
                        </div>
                      </div>
                    </SwipeRow>
                  )
                })}
              </div>

              {/* Add Track Form */}
              <form onSubmit={handleAddTrackToPlaylist} className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-border">
                <input
                  type="text"
                  value={newTrackTitle}
                  onChange={(e) => setNewTrackTitle(e.target.value)}
                  placeholder="Song title..."
                  className="flex-1 h-9 rounded-full border border-border bg-background px-3.5 text-xs focus:outline-none"
                />
                <input
                  type="text"
                  value={newTrackArtist}
                  onChange={(e) => setNewTrackArtist(e.target.value)}
                  placeholder="Artist..."
                  className="flex-1 h-9 rounded-full border border-border bg-background px-3.5 text-xs focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-9 px-4 rounded-full bg-foreground text-background text-xs font-semibold cursor-pointer shrink-0"
                >
                  + Add Song
                </button>
              </form>

              <div className="flex items-center justify-between gap-2 pt-1">
                <Link
                  href={`/playlists/${activePlaylist.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
                >
                  <span>View Full Playlist</span>
                  <ArrowUpRight className="size-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={() => onNotify(`Exported "${activePlaylist.name}" to Spotify & Apple Music`)}
                  className="h-8.5 px-4 rounded-full bg-foreground text-background text-xs font-semibold cursor-pointer hover:opacity-90"
                >
                  Export Playlist
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ================================================================= */}
      {/* BLURRED MODAL 5: CREATE NEW PLAYLIST                              */}
      {/* ================================================================= */}
      <AnimatePresence>
        {newPlaylistOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-md"
            onClick={() => setNewPlaylistOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-[28px] border border-border bg-card p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-base font-semibold text-foreground">Create New Playlist</h2>
                <button
                  type="button"
                  onClick={() => setNewPlaylistOpen(false)}
                  className="size-8 rounded-full hover:bg-secondary flex items-center justify-center cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>
              <form onSubmit={handleCreatePlaylist} className="space-y-4">
                <input
                  type="text"
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  autoFocus
                  placeholder="e.g. Late Night Sci-Fi Reading"
                  className="w-full h-11 rounded-2xl border border-border bg-background px-4 text-sm text-foreground focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setNewPlaylistOpen(false)}
                    className="h-9 px-4 rounded-full border border-border text-xs font-medium cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="h-9 px-5 rounded-full bg-foreground text-background text-xs font-semibold cursor-pointer"
                  >
                    Create
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
