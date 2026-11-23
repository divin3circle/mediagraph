"use client"

import React, { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { AnimatePresence, motion } from "framer-motion"
import {
  ArrowUpRight,
  BookmarkPlus,
  Check,
  LayoutGrid,
  ListMusic,
  Network,
  Pause,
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
  SEED_LIBRARY_ITEMS,
  type LibraryItem,
  type MoodFilterQuery,
} from "@media-graph/shared"
import { getFirebaseServices } from "@/lib/firebase"
import { useAuth } from "@/hooks/useAuth"
import {
  removeLibraryItem,
  SEED_PLAYLISTS,
  subscribeLibrary,
  subscribePlaylists,
  upsertLibraryItem,
  upsertPlaylist,
  type PlaylistTrack,
  type VaultPlaylist,
} from "@/lib/vaultStore"
import Antigravity from "@/components/ui/Antigravity"
import AccordionGallery from "@/components/ui/AccordionGallery"
import DecayCard from "@/components/ui/DecayCard"
import GradualBlur from "@/components/ui/GradualBlur"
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

export default function VaultView({ onNotify }: VaultViewProps) {
  const { user } = useAuth()
  const [library, setLibrary] = useState<LibraryItem[]>(SEED_LIBRARY_ITEMS)
  const [collectionTab, setCollectionTab] = useState<CollectionTab>("all")
  const [viewMode, setViewMode] = useState<"grid" | "graph">("grid")

  // Blurred Modals
  const [captureModalOpen, setCaptureModalOpen] = useState(false)
  const [moodModalOpen, setMoodModalOpen] = useState(false)
  const [inspectedItem, setInspectedItem] = useState<LibraryItem | null>(null)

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
  const [playlists, setPlaylists] = useState<VaultPlaylist[]>(SEED_PLAYLISTS)
  const [activePlaylist, setActivePlaylist] = useState<VaultPlaylist | null>(null)
  const [newPlaylistOpen, setNewPlaylistOpen] = useState(false)
  const [newPlaylistName, setNewPlaylistName] = useState("")
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null)
  const [newTrackTitle, setNewTrackTitle] = useState("")
  const [newTrackArtist, setNewTrackArtist] = useState("")
  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    const unsubLib = subscribeLibrary(user?.uid, setLibrary)
    const unsubPl = subscribePlaylists(user?.uid, setPlaylists)
    return () => {
      unsubLib()
      unsubPl()
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current = null
      }
    }
  }, [user?.uid])

  const handleTogglePlayTrack = async (track: PlaylistTrack) => {
    if (playingTrackId === track.id) {
      audioRef.current?.pause()
      setPlayingTrackId(null)
      return
    }

    let previewUrl = track.previewUrl
    if (!previewUrl) {
      try {
        const res = await fetch(
          `https://itunes.apple.com/search?term=${encodeURIComponent(`${track.title} ${track.artist}`)}&media=music&entity=song&limit=1`,
        )
        if (res.ok) {
          const data = (await res.json()) as {
            results?: Array<{ previewUrl?: string }>
          }
          previewUrl = data.results?.[0]?.previewUrl
        }
      } catch {}
    }

    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }

    if (previewUrl) {
      const audio = new Audio(previewUrl)
      audio.onended = () => setPlayingTrackId(null)
      audioRef.current = audio
      void audio.play().catch(() => {})
      setPlayingTrackId(track.id)
      onNotify(`▶ Playing preview: "${track.title}" by ${track.artist}`)
    } else {
      setPlayingTrackId(track.id)
      onNotify(`▶ Playing "${track.title}" by ${track.artist}`)
    }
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

    try {
      const res = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(`${queryTitle} ${queryArtist}`.trim())}&media=music&entity=song&limit=1`,
      )
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{
            artworkUrl100?: string
            artistName?: string
            trackTimeMillis?: number
            previewUrl?: string
          }>
        }
        const hit = data.results?.[0]
        if (hit) {
          if (hit.artworkUrl100) coverUrl = hit.artworkUrl100.replace("100x100bb", "600x600bb")
          if (hit.artistName && !queryArtist) artist = hit.artistName
          if (hit.trackTimeMillis) duration = formatDurationMs(hit.trackTimeMillis)
          if (hit.previewUrl) previewUrl = hit.previewUrl
        }
      }
    } catch {}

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
      const { app } = getFirebaseServices()
      const res = await extractMediaFromRawInput(captureInput, app, "prefer_on_device")

      let coverUrl = DEFAULT_MEDIA_COVER
      let canonicalId = `${res.data.mediaType}:${res.data.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`

      if (typeof navigator === "undefined" || navigator.onLine) {
        try {
          const enrichRes = await fetch(
            `/api/enrich?title=${encodeURIComponent(res.data.title)}&mediaType=${encodeURIComponent(res.data.mediaType)}`,
          )
          if (enrichRes.ok) {
            const enriched = (await enrichRes.json()) as { coverUrl?: string; canonicalId?: string }
            if (enriched.coverUrl) coverUrl = enriched.coverUrl
            if (enriched.canonicalId) canonicalId = enriched.canonicalId
          }
        } catch {
          // Offline fallback cover
        }
      }

      const newItem: LibraryItem = {
        ...res.data,
        id: "item-" + Date.now(),
        canonicalId,
        coverUrl,
        curatorNote: "Saved to personal Taste Vault",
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

  const edges = useMemo(() => buildTasteEdges(library), [library])

  const filteredItems = useMemo(() => {
    return library.filter((item) => {
      if (collectionTab === "watchlist" && item.mediaType !== "movie") return false
      if (collectionTab === "reading_list" && item.mediaType !== "book") return false
      if (collectionTab === "playlists" && item.mediaType !== "music") return false

      if (parsedMood) {
        const matchesType = parsedMood.targetMediaTypes.includes(item.mediaType)
        const matchesVibe = item.vibeTags.some((t) =>
          parsedMood.requiredVibes.includes(t.toLowerCase()),
        )
        if (!matchesType && !matchesVibe) return false
      }
      return true
    })
  }, [library, collectionTab, parsedMood])

  // Compute clean 2D coordinates for spherical nodes
  const graphNodes = useMemo(() => {
    const coords = new Map<string, { x: number; y: number }>()
    const items = filteredItems
    const count = items.length || 1
    items.forEach((item, idx) => {
      const angle = (idx / count) * Math.PI * 2 - Math.PI / 2
      const radiusX = idx % 2 === 0 ? 34 : 21
      const radiusY = idx % 2 === 0 ? 33 : 20
      coords.set(item.id, {
        x: 50 + Math.cos(angle) * radiusX,
        y: 50 + Math.sin(angle) * radiusY,
      })
    })
    return coords
  }, [filteredItems])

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

                {/* Spherical Media Orb */}
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.18 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    setInspectedItem(item)
                    setEditingNote(item.curatorNote)
                  }}
                  aria-label={item.title}
                  className={`size-14 sm:size-16 rounded-full overflow-hidden border-2 shadow-lg cursor-pointer transition-shadow ${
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
        </div>
      )}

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
                  placeholder="Paste any TikTok/YouTube caption, Spotify link, or movie/book recommendation..."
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
                  const isTrackPlaying = playingTrackId === tr.id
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
                              void handleTogglePlayTrack(tr)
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
