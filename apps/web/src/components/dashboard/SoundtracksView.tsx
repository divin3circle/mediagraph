"use client"

import React, { useEffect, useMemo, useRef, useState } from "react"
import { motion } from "framer-motion"
import {
  BookmarkPlus,
  Check,
  Headphones,
  Pause,
  Play,
  RefreshCw,
  Share2,
  Trash2,
} from "lucide-react"
import {
  type HybridRoutingMode,
  type LibraryItem,
  type SoundtrackCandidate,
} from "@media-graph/shared"
import { useThemeMode } from "@/hooks/useThemeMode"
import { useAuth } from "@/hooks/useAuth"
import { useAudioPlayer } from "@/components/player/AudioPlayerProvider"
import { subscribeLibrary, upsertPlaylist, type VaultPlaylist } from "@/lib/vaultStore"
import {
  computeSonicFitScores,
  fetchSoundtrackScore,
} from "@/lib/recommendClient"
import { getCachedGeneration, setCachedGeneration } from "@/lib/generationCache"
import {
  consumeQuotaOp,
  DailyQuotaError,
  QUOTA_DENIED_DESCRIPTION,
  QUOTA_DENIED_TITLE,
  newOperationId,
} from "@/lib/dailyQuota"
import { fetchItunesSongs } from "@/lib/itunesPreviewCache"
import GradualBlur from "@/components/ui/GradualBlur"
import InfiniteMenu, { type InfiniteMenuItem } from "@/components/ui/InfiniteMenu"
import EmptyState from "@/components/ui/EmptyState"
import Ribbon from "@/components/ui/ribbon"
import SoundtrackPromptInput, {
  type SoundtrackAttachment,
  type SoundtrackPhaseFilter,
} from "@/components/ui/SoundtrackPromptInput"

export interface SoundtracksViewProps {
  onNotify: (msg: string) => void
  defaultRoutingMode?: HybridRoutingMode
  autoplaySpheres?: boolean
}

interface SoundtrackItem extends SoundtrackCandidate {
  id: string
  duration: string
  coverUrl: string
  previewUrl?: string
  resolved: boolean
}

interface SoundtrackMenuNode extends InfiniteMenuItem {
  track: SoundtrackItem
}

const MIN_RESOLVED_TRACKS = 10

function formatMs(ms?: number): string | null {
  if (!ms || !Number.isFinite(ms)) return null
  const totalSec = Math.round(ms / 1000)
  return `${Math.floor(totalSec / 60)}:${(totalSec % 60).toString().padStart(2, "0")}`
}

function normalizeTitle(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "")
}

async function resolveCandidate(
  source: LibraryItem,
  candidate: SoundtrackCandidate,
  idx: number,
): Promise<SoundtrackItem> {
  let coverUrl = source.coverUrl
  let duration = ""
  let previewUrl: string | undefined
  let resolved = false

  const hits = await fetchItunesSongs(`${candidate.title} ${candidate.creator}`, 5)
  const target = normalizeTitle(candidate.title)
  const hit =
    hits.find((h) => h.trackName && normalizeTitle(h.trackName) === target) ?? hits[0]
  if (hit) {
    resolved = true
    if (hit.artworkUrl100) coverUrl = hit.artworkUrl100.replace("100x100bb", "600x600bb")
    duration = formatMs(hit.trackTimeMillis) ?? ""
    previewUrl = hit.previewUrl ?? undefined
  }

  return {
    ...candidate,
    id: `st-${source.id}-${idx}`,
    duration,
    coverUrl,
    previewUrl,
    resolved,
  }
}

export default function SoundtracksView({
  onNotify,
  defaultRoutingMode = "prefer_on_device",
  autoplaySpheres = true,
}: SoundtracksViewProps) {
  const { user } = useAuth()
  const { isDark } = useThemeMode()
  const [library, setLibrary] = useState<LibraryItem[]>([])
  const [routingMode, setRoutingMode] = useState<HybridRoutingMode>(defaultRoutingMode)
  const [selectedSourceId, setSelectedSourceId] = useState<string>("")
  const [phaseFilter, setPhaseFilter] = useState<SoundtrackPhaseFilter>("All")
  const [tracks, setTracks] = useState<SoundtrackItem[]>([])
  const [generating, setGenerating] = useState(false)
  const [savedToVault, setSavedToVault] = useState(false)
  const generationRef = useRef(0)
  const { toggleTrack, isActive } = useAudioPlayer()

  useEffect(() => {
    setRoutingMode(defaultRoutingMode)
  }, [defaultRoutingMode])

  useEffect(() => {
    const unsub = subscribeLibrary(user?.uid, setLibrary)
    return () => {
      unsub()
    }
  }, [user?.uid])

  const sourceCandidates = useMemo(
    () => library.filter((item) => item.mediaType === "book" || item.mediaType === "movie"),
    [library],
  )

  const activeSource = useMemo(
    () => sourceCandidates.find((x) => x.id === selectedSourceId) || sourceCandidates[0] || library[0],
    [sourceCandidates, selectedSourceId, library],
  )

  const runGeneration = async (
    item: LibraryItem,
    mode: HybridRoutingMode,
    tweakNote?: string,
    forceRefresh = false,
  ) => {
    const cacheKey = `${item.id}::${mode}`
    if (!tweakNote && !forceRefresh) {
      const cached = await getCachedGeneration<SoundtrackItem[]>(user?.uid, "soundtrack", cacheKey)
      if (cached && cached.length > 0) {
        setTracks(cached)
        return
      }
    }

    if (mode === "prefer_cloud") {
      try {
        await consumeQuotaOp(user?.uid, newOperationId())
      } catch (err) {
        if (err instanceof DailyQuotaError) {
          onNotify(`${QUOTA_DENIED_TITLE} - ${QUOTA_DENIED_DESCRIPTION}`)
        }
        return
      }
    }

    const generation = ++generationRef.current
    setGenerating(true)
    setSavedToVault(false)
    try {
      const { tracks: candidates } = await fetchSoundtrackScore({
        sourceItem: item,
        routingMode: mode,
        tweakNote,
      })
      if (generation !== generationRef.current) return

      const resolved = await Promise.all(
        candidates.map((c, idx) => resolveCandidate(item, c, idx)),
      )
      if (generation !== generationRef.current) return

      const ok = resolved.filter((t) => t.resolved)
      const keep = ok.length >= MIN_RESOLVED_TRACKS ? ok : resolved

      const scores = await computeSonicFitScores(item, keep, {
        preferLocal: mode === "prefer_on_device",
      })
      if (generation !== generationRef.current) return

      const built = keep.map((t, i) => ({ ...t, matchScore: scores[i] ?? t.matchScore }))
      setTracks(built)
      if (!tweakNote) {
        await setCachedGeneration(user?.uid, "soundtrack", cacheKey, built)
      }
      if (tweakNote) {
        onNotify(`Tuned soundtrack for "${item.title}"`)
      }
    } finally {
      if (generation === generationRef.current) {
        setGenerating(false)
      }
    }
  }

  useEffect(() => {
    if (activeSource) {
      runGeneration(activeSource, routingMode)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSource?.id, routingMode])

  const visibleTracks = useMemo(() => {
    if (phaseFilter === "All") return tracks
    const filtered = tracks.filter((t) => t.phase === phaseFilter)
    return filtered.length > 0 ? filtered : tracks
  }, [tracks, phaseFilter])

  const menuItems = useMemo<SoundtrackMenuNode[]>(
    () =>
      visibleTracks.map((tr) => ({
        image: tr.coverUrl,
        title: tr.title,
        description: `${tr.creator} • ${tr.listeningContext || tr.reason}`,
        track: tr,
      })),
    [visibleTracks],
  )

  const handleSaveAsPlaylist = () => {
    if (!activeSource || tracks.length === 0) return
    const newPlaylist: VaultPlaylist = {
      id: "pl-" + Date.now(),
      name: `${activeSource.title} (Score)`,
      description: `AI companion soundtrack for ${activeSource.title} by ${activeSource.creator}. ${tracks.length} picks across Opening, Tension, Climax & Afterglow.`,
      vibeTag: activeSource.vibeTags[0] || "soundtrack",
      tracks: tracks.map((t) => ({
        id: t.id,
        title: t.title,
        artist: t.creator,
        duration: t.duration,
        coverUrl: t.coverUrl,
        previewUrl: t.previewUrl,
      })),
    }

    void upsertPlaylist(user?.uid, newPlaylist)
    setSavedToVault(true)
    onNotify(`Saved "${newPlaylist.name}" to My Vault → Playlists`)
  }

  const handleRemoveTrack = (id: string) => {
    setTracks((prev) => prev.filter((t) => t.id !== id))
    onNotify("Removed track from sphere")
  }

  const togglePlayTrack = (tr: SoundtrackItem) => {
    toggleTrack({
      id: tr.id,
      title: tr.title,
      artist: tr.creator,
      coverUrl: tr.coverUrl,
      duration: tr.duration,
      previewUrl: tr.previewUrl,
    })
  }

  const handlePromptSubmit = (prompt: string, attachments: SoundtrackAttachment[]) => {
    if (!activeSource) return
    const attachmentNote =
      attachments.length > 0
        ? ` [References: ${attachments.map((a) => a.name).join(", ")}]`
        : ""
    runGeneration(activeSource, routingMode, `${prompt}${attachmentNote}`)
  }

  const handleExportTracklist = async () => {
    if (!activeSource || tracks.length === 0) return
    const lines = [
      `${activeSource.title} (Score) - Media Graph companion soundtrack`,
      ...tracks.map((t, i) => `${i + 1}. ${t.title} - ${t.creator} [${t.phase}]`),
    ]
    try {
      await navigator.clipboard.writeText(lines.join("\n"))
      onNotify(`Copied "${activeSource.title}" tracklist to clipboard`)
    } catch {
      onNotify("Clipboard unavailable in this browser")
    }
  }

  const leadTrackActive = tracks.length > 0 && isActive(tracks[0].id)

  return (
    <div className="w-full flex flex-col md:mt-24 gap-5 pb-8 relative">
      {/* ================================================================= */}
      {/* TOP STRIP: CLEAN SOURCE BOOK/FILM SELECTOR + REFRESH              */}
      {/* ================================================================= */}
      <div className="flex items-center justify-between gap-2 sm:gap-3 px-1 min-w-0 w-full">
        <div className="min-w-0 flex-1 flex items-center gap-2 overflow-x-auto touch-pan-x pb-1 md:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {sourceCandidates.map((item) => {
            const isSelected = item.id === activeSource?.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedSourceId(item.id)}
                className={`shrink-0 inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer border ${
                  isSelected
                    ? "bg-foreground text-background border-foreground shadow-xs"
                    : "bg-card text-muted-foreground border-border hover:text-foreground"
                }`}
              >
                <img
                  src={item.coverUrl}
                  alt={item.title}
                  className="size-6 rounded-full object-cover shrink-0"
                />
                <span>{item.title}</span>
              </button>
            )
          })}
        </div>

        <button
          type="button"
          onClick={() => activeSource && runGeneration(activeSource, routingMode, undefined, true)}
          disabled={generating}
          className="h-8 px-3.5 rounded-full border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          {generating ? <Ribbon size={14} /> : <RefreshCw className="size-3.5" />}
          <span className="hidden sm:inline">{generating ? "Scoring…" : "Refresh Score"}</span>
        </button>
      </div>

      {/* ================================================================= */}
      {/* MAIN SPLIT: COMPANION ARTWORK LEFT + 3D INFINITE MENU SPHERE RIGHT */}
      {/* ================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* LEFT COLUMN: FULL-BLEED COMPANION ARTWORK CARD */}
        {activeSource && (
          <motion.div
            key={activeSource.id}
            initial={{ opacity: 0, scale: 0.97, filter: "blur(6px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-4 relative rounded-[28px] overflow-hidden min-h-[380px] lg:min-h-[540px] bg-zinc-900 shadow-md group"
          >
            <img
              src={activeSource.coverUrl}
              alt={activeSource.title}
              className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700"
            />
            <GradualBlur
              position="bottom"
              height="15rem"
              strength={2.6}
              layers={8}
              curve="bezier"
              tint="rgba(10, 10, 14, 0.88)"
              zIndex={2}
            />

            {/* Top Pills */}
            <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-10">
              <span className="px-3 py-1 rounded-full bg-black/55 text-white text-[10.5px] font-bold uppercase tracking-wider backdrop-blur-md border border-white/15">
                {activeSource.mediaType} • {activeSource.pacing || "slow-burn"}
              </span>
              <span className="px-3 py-1 rounded-full bg-white/90 text-zinc-950 text-[10.5px] font-bold shadow-xs">
                {tracks[0]?.matchScore || 97}% Sonic Fit
              </span>
            </div>

            {/* Bottom Overlaid Title, Summary & Actions */}
            <div className="absolute inset-x-5 bottom-5 z-10 text-white flex flex-col gap-3">
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-white/75 flex items-center gap-1.5">
                  <Headphones className="size-3.5" />
                  <span>Companion Soundtrack</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight mt-1 leading-tight">
                  {activeSource.title}
                </h2>
                <p className="text-xs text-white/80 mt-1.5 leading-relaxed line-clamp-3">
                  {activeSource.moodSummary}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const first = tracks[0]
                    if (first) togglePlayTrack(first)
                  }}
                  className="h-9.5 px-4 rounded-full bg-white text-zinc-950 text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                >
                  {leadTrackActive ? (
                    <Pause className="size-3.5 fill-zinc-950" />
                  ) : (
                    <Play className="size-3.5 fill-zinc-950 ml-0.5" />
                  )}
                  <span>{leadTrackActive ? "Pause Score" : "Play Score"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveAsPlaylist}
                  className="h-9.5 px-4 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 backdrop-blur-md border border-white/20 transition-colors cursor-pointer"
                >
                  {savedToVault ? <Check className="size-3.5" /> : <BookmarkPlus className="size-3.5" />}
                  <span>{savedToVault ? "Saved to Playlists" : "Save Playlist"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleExportTracklist()}
                  className="size-9.5 rounded-full bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center backdrop-blur-md border border-white/20 transition-colors cursor-pointer"
                  aria-label="Copy tracklist"
                  title="Copy tracklist"
                >
                  <Share2 className="size-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {/* RIGHT COLUMN: 3D INFINITE MENU SOUNDTRACK SPHERE */}
        <div className="lg:col-span-8 relative rounded-[28px] overflow-hidden h-[370px] sm:h-[440px] lg:h-[540px] border border-border/60 bg-background/40">
          {/* Top-left subtle cue */}
          <div className="absolute top-4 left-4 sm:left-5 z-10 pointer-events-none flex items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-card/80 backdrop-blur-md border border-border text-[11px] font-medium text-muted-foreground">
              Drag sphere to explore {visibleTracks.length} matched tracks
            </span>
          </div>

          {menuItems.length > 0 ? (
            <InfiniteMenu
              items={menuItems}
              count={140}
              tileSize={0.62}
              roundness={0.22}
              zoom={1.5}
              pullBack={1}
              stretch={0.55}
              inertia={0.62}
              autoplay={autoplaySpheres ? 4 : 0}
              grayscale={true}
              dim={0.52}
              intro={true}
              theme={isDark ? "dark" : "light"}
              accentColor={isDark ? "#ffffff" : "#120f17"}
              onItemClick={(item) => togglePlayTrack(item.track)}
              renderInfo={(item, _idx, moving, layoutMode) => {
                const tr = item.track
                const isPlaying = isActive(tr.id)
                const isStacked = layoutMode === "stacked"
                return (
                  <div
                    className="infinite-menu__info"
                    data-moving={moving}
                    data-layout={layoutMode}
                  >
                    <div
                      className={`infinite-menu__title flex flex-col ${
                        isStacked
                          ? "items-start text-left !right-[124px] !bottom-[60px]"
                          : "items-end text-right"
                      }`}
                    >
                      <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-widest opacity-65 mb-0.5">
                        {tr.phase} • {tr.matchScore}% Match
                      </span>
                      <span className={isStacked ? "line-clamp-1" : ""}>{tr.title}</span>
                    </div>

                    <p
                      className={`infinite-menu__description ${
                        isStacked ? "!right-[124px] !bottom-[22px] text-xs" : ""
                      }`}
                    >
                      <span className="font-semibold opacity-100">{tr.creator}</span>
                      {" · "}
                      {tr.duration || "—"}
                      {!isStacked && (
                        <>
                          <br />
                          {tr.listeningContext || tr.reason}
                        </>
                      )}
                    </p>

                    <div
                      className={`infinite-menu__action !w-auto !h-auto !bg-transparent !flex items-center gap-2 ${
                        isStacked ? "!right-4 !bottom-5" : ""
                      }`}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          togglePlayTrack(tr)
                        }}
                        aria-label={isPlaying ? `Pause ${tr.title}` : `Play ${tr.title}`}
                        className="size-11 sm:size-12 rounded-full bg-foreground text-background flex items-center justify-center shadow-lg hover:scale-105 transition-transform cursor-pointer"
                      >
                        {isPlaying ? (
                          <Pause className="size-4 sm:size-5 fill-current" />
                        ) : (
                          <Play className="size-4 sm:size-5 fill-current ml-0.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleRemoveTrack(tr.id)
                        }}
                        aria-label={`Remove ${tr.title}`}
                        title="Remove track"
                        className="size-9 sm:size-10 rounded-full bg-card/90 text-foreground border border-border flex items-center justify-center shadow-md hover:bg-destructive hover:text-white transition-colors cursor-pointer"
                      >
                        <Trash2 className="size-3.5 sm:size-4" />
                      </button>
                    </div>
                  </div>
                )
              }}
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center p-6">
              <EmptyState
                loading={generating}
                loadingLabel="Scoring soundtrack…"
                icon={<Headphones className="size-5" />}
                title={
                  activeSource
                    ? "No tracks in your soundtrack sphere"
                    : "No films or books in your Vault yet"
                }
                description={
                  activeSource
                    ? "Use the prompt bar below to generate a new score or reset the phase filter."
                    : "Save a film or book to your Vault (Smart Capture or Cmd+K) and its companion score will compose here."
                }
                actionLabel={activeSource ? "Reset Phase Filter" : undefined}
                onAction={activeSource ? () => setPhaseFilter("All") : undefined}
                secondaryLabel="Open Smart Capture"
                onSecondaryAction={() => onNotify("Use the + button or press Cmd+K to capture a link")}
                className="max-w-sm border-none bg-transparent"
              />
            </div>
          )}
        </div>
      </div>

      {/* ================================================================= */}
      {/* FLOATING AI PROMPT INPUT (WITH ENGINE & ARC DROPDOWNS)            */}
      {/* ================================================================= */}
      <div className="relative z-20 pt-1">
        <SoundtrackPromptInput
          routingMode={routingMode}
          onRoutingModeChange={setRoutingMode}
          phaseFilter={phaseFilter}
          onPhaseFilterChange={setPhaseFilter}
          generating={generating}
          onStop={() => setGenerating(false)}
          onSubmitPrompt={handlePromptSubmit}
          sourceTitle={activeSource?.title}
        />
      </div>
    </div>
  )
}
