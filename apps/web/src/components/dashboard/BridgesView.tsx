"use client"

import React, { useEffect, useMemo, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import {
  ArrowRight,
  BookmarkPlus,
  Check,
  ChevronDown,
  Compass,
  RefreshCw,
  X,
} from "lucide-react"
import {
  SEED_LIBRARY_ITEMS,
  type CrossMediaMatch,
  type LibraryItem,
  type MediaType,
} from "@media-graph/shared"
import { useThemeMode } from "@/hooks/useThemeMode"
import { useAuth } from "@/hooks/useAuth"
import { subscribeLibrary, upsertLibraryItem } from "@/lib/vaultStore"
import { fetchVectorRecommendations } from "@/lib/recommendClient"
import Antigravity from "@/components/ui/Antigravity"
import EmptyState from "@/components/ui/EmptyState"
import Ribbon from "@/components/ui/ribbon"
import SoundtrackPromptInput, {
  type SoundtrackAttachment,
} from "@/components/ui/SoundtrackPromptInput"
import BridgeSourceModal from "./bridges/BridgeSourceModal"

export interface BridgesViewProps {
  onNotify: (msg: string) => void
}

interface BridgeNode extends CrossMediaMatch {
  id: string
  coverUrl: string
  x: number
  y: number
}

const DEFAULT_COVER =
  "https://image.tmdb.org/t/p/w500/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg"
const BRIDGES_CACHE_KEY = "mediagraph_bridges_cache_v1"

async function enrichCover(title: string, mediaType: MediaType): Promise<string> {
  try {
    const res = await fetch(
      `/api/enrich?title=${encodeURIComponent(title)}&mediaType=${encodeURIComponent(mediaType)}`,
      { signal: AbortSignal.timeout(3500) },
    )
    if (res.ok) {
      const data = (await res.json()) as { coverUrl?: string }
      if (data.coverUrl) return data.coverUrl
    }
  } catch {}
  return DEFAULT_COVER
}

const ORBIT_POSITIONS: Array<{ x: number; y: number }> = [
  { x: 24, y: 26 },
  { x: 76, y: 26 },
  { x: 23, y: 74 },
  { x: 77, y: 74 },
]

export default function BridgesView({ onNotify }: BridgesViewProps) {
  const { user } = useAuth()
  const { isDark } = useThemeMode()
  const [library, setLibrary] = useState<LibraryItem[]>(SEED_LIBRARY_ITEMS)
  const [sourceItem, setSourceItem] = useState<LibraryItem>(SEED_LIBRARY_ITEMS[0])
  const [targetFormat, setTargetFormat] = useState<MediaType | "all">("all")
  const [bridges, setBridges] = useState<BridgeNode[]>([])
  const [loading, setLoading] = useState(false)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [savedTitles, setSavedTitles] = useState<string[]>([])
  const [pickerOpen, setPickerOpen] = useState(false)

  useEffect(() => {
    return subscribeLibrary(user?.uid, (items) => {
      if (items.length > 0) {
        setLibrary(items)
        setSourceItem((prev) =>
          prev.id === SEED_LIBRARY_ITEMS[0].id && items[0].id !== prev.id ? items[0] : prev,
        )
      }
    })
  }, [user?.uid])

  const runBridge = async (item: LibraryItem, format: MediaType | "all", twist?: string) => {
    const cacheKey = `${item.id}::${format}`
    if (!twist && typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(BRIDGES_CACHE_KEY)
        const parsed = raw ? (JSON.parse(raw) as Record<string, BridgeNode[]>) : {}
        if (parsed[cacheKey] && parsed[cacheKey].length > 0) {
          setBridges(parsed[cacheKey])
          return
        }
      } catch {}
    }

    setLoading(true)
    setHoveredId(null)
    try {
      const res = await fetchVectorRecommendations({
        sourceItem: item,
        targetFormat: format,
        routingMode: "prefer_cloud",
        tweakNote: twist,
      })
      const topMatches = res.matches.slice(0, 4)
      const covers = await Promise.all(
        topMatches.map((m) => enrichCover(m.title, m.mediaType)),
      )
      const nodes: BridgeNode[] = topMatches.map((m, idx) => {
        const pos = ORBIT_POSITIONS[idx % ORBIT_POSITIONS.length]
        return {
          ...m,
          id: `br-${item.id}-${idx}-${Date.now()}`,
          coverUrl: covers[idx] || DEFAULT_COVER,
          x: pos.x,
          y: pos.y,
        }
      })
      setBridges(nodes)
      if (!twist && typeof window !== "undefined") {
        try {
          const raw = window.localStorage.getItem(BRIDGES_CACHE_KEY)
          const parsed = raw ? (JSON.parse(raw) as Record<string, BridgeNode[]>) : {}
          parsed[cacheKey] = nodes
          window.localStorage.setItem(BRIDGES_CACHE_KEY, JSON.stringify(parsed))
        } catch {}
      }
      if (twist) onNotify(`Twisted bridge from "${item.title}"`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    runBridge(sourceItem, targetFormat)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceItem.id, targetFormat])

  const handleSaveBridge = (node: BridgeNode) => {
    const item: LibraryItem = {
      id: `bridge-saved-${Date.now()}`,
      canonicalId: `bridge-${node.mediaType}-${Date.now()}`,
      title: node.title,
      creator: node.creator,
      mediaType: node.mediaType,
      coverUrl: node.coverUrl,
      vibeTags: node.sharedVibes,
      moodSummary: node.reason,
      curatorNote: node.reason,
      pacing: "measured",
      inferenceSource: "cloud",
      createdAt: Date.now(),
    }
    void upsertLibraryItem(user?.uid, item).then(setLibrary)
    setSavedTitles((prev) => (prev.includes(node.title) ? prev : [...prev, node.title]))
    const listName =
      node.mediaType === "movie" ? "Watchlist" : node.mediaType === "book" ? "Reading List" : "Vault"
    onNotify(`Saved "${node.title}" to My Vault → ${listName}`)
  }

  const handleHopToNode = (node: BridgeNode) => {
    setSourceItem({
      id: `hop-${node.title.toLowerCase().replace(/\s+/g, "-")}`,
      canonicalId: `hop-${node.mediaType}-${Date.now()}`,
      title: node.title,
      creator: node.creator,
      mediaType: node.mediaType,
      coverUrl: node.coverUrl,
      vibeTags: node.sharedVibes,
      moodSummary: node.reason,
      curatorNote: node.reason,
      pacing: "measured",
      inferenceSource: "cloud",
      createdAt: Date.now(),
    })
    onNotify(`Re-centered bridge on "${node.title}"`)
  }

  const handleCreateCustomSource = async (title: string, mediaType: MediaType) => {
    const id = `custom-${Date.now()}`
    const initial: LibraryItem = {
      id,
      canonicalId: `custom-${mediaType}-${Date.now()}`,
      title,
      creator: "Custom Seed",
      mediaType,
      coverUrl: DEFAULT_COVER,
      vibeTags: ["atmospheric", "immersive", "emotional-resonance"],
      moodSummary: `Cross-media emotional DNA extracted from ${title}.`,
      curatorNote: "Custom bridge anchor",
      pacing: "measured",
      inferenceSource: "cloud",
      createdAt: Date.now(),
    }
    setSourceItem(initial)
    const realCover = await enrichCover(title, mediaType)
    if (realCover !== DEFAULT_COVER) {
      setSourceItem((prev) => (prev.id === id ? { ...prev, coverUrl: realCover } : prev))
    }
  }

  const formatOptions: Array<{ id: MediaType | "all"; label: string }> = [
    { id: "all", label: "All Formats" },
    { id: "book", label: "→ Books" },
    { id: "movie", label: "→ Movies" },
    { id: "music", label: "→ Music" },
  ]

  const activeHovered = useMemo(
    () => bridges.find((b) => b.id === hoveredId) || null,
    [bridges, hoveredId],
  )

  return (
    <div className="w-full flex flex-col gap-3 pb-6 min-w-0">
      {/* TOP CONTROLS */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 z-20">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-full bg-card/90 backdrop-blur-md border border-border text-xs font-semibold text-foreground hover:bg-secondary transition-colors cursor-pointer shadow-xs"
          >
            <img
              src={sourceItem.coverUrl}
              alt={sourceItem.title}
              className="size-6 rounded-full object-cover shrink-0"
            />
            <span className="text-muted-foreground font-medium hidden sm:inline">From:</span>
            <span className="max-w-[140px] truncate">{sourceItem.title}</span>
            <ChevronDown className="size-3.5 text-muted-foreground" />
          </button>

          <button
            type="button"
            onClick={() => runBridge(sourceItem, targetFormat)}
            disabled={loading}
            className="size-8 rounded-full border border-border bg-card/90 backdrop-blur-md text-foreground hover:bg-secondary flex items-center justify-center cursor-pointer"
            title="Re-run bridge"
            aria-label="Re-run bridge"
          >
            {loading ? <Ribbon size={14} /> : <RefreshCw className="size-3.5" />}
          </button>
        </div>

        <div className="flex items-center gap-1 rounded-full bg-card/90 backdrop-blur-md p-1 border border-border overflow-x-auto touch-pan-x max-w-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {formatOptions.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTargetFormat(opt.id)}
              className={`shrink-0 px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                targetFormat === opt.id
                  ? "bg-foreground text-background shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* SPATIAL BRIDGE CONSTELLATION */}
      <div className="relative w-full h-[520px] sm:h-[580px] rounded-[28px] overflow-visible">
        <div className="absolute inset-0 rounded-[28px] overflow-hidden pointer-events-none">
          <Antigravity
            colors={["#10b981", "#818cf8", "#f472b6"]}
            count={850}
            magnetRadius={7}
            ringRadius={5}
            particleSize={0.75}
            ambient={0.16}
            autoAnimate={true}
            lightMode={!isDark}
          />
        </div>

        {bridges.length === 0 || loading ? (
          <div className="relative z-10 h-full flex items-center justify-center p-4">
            <EmptyState
              loading={loading}
              loadingLabel="Mapping bridges…"
              icon={<Compass className="size-5" />}
              title="No bridges found for this filter"
              description="Try switching the target format or choosing a different anchor item."
              actionLabel="Choose Anchor"
              onAction={() => setPickerOpen(true)}
              secondaryLabel="Show All Formats"
              onSecondaryAction={() => setTargetFormat("all")}
              className="max-w-md"
            />
          </div>
        ) : (
          <>
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
            >
              {bridges.map((node) => {
                const isActive = hoveredId === node.id
                return (
                  <line
                    key={`edge-${node.id}`}
                    x1="50"
                    y1="50"
                    x2={node.x}
                    y2={node.y}
                    stroke={
                      isActive
                        ? "#10b981"
                        : isDark
                          ? "rgba(255,255,255,0.18)"
                          : "rgba(18,15,23,0.18)"
                    }
                    strokeWidth={isActive ? "0.45" : "0.25"}
                    strokeDasharray={isActive ? "none" : "1.2 1.2"}
                  />
                )
              })}
            </svg>

            {bridges.map((node) => (
              <div
                key={`lbl-${node.id}`}
                style={{ left: `${(50 + node.x) / 2}%`, top: `${(50 + node.y) / 2}%` }}
                className="hidden sm:flex -translate-x-1/2 -translate-y-1/2 absolute z-10 pointer-events-none px-2.5 py-0.5 rounded-full bg-card/85 backdrop-blur-md border border-border text-[10px] font-semibold text-muted-foreground whitespace-nowrap shadow-xs"
              >
                #{node.sharedVibes[0] || "vibe"} · {node.matchScore}%
              </div>
            ))}

            {/* CENTER ANCHOR */}
            <div
              style={{ left: "50%", top: "50%" }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center text-center"
            >
              <div className="relative">
                <div className="absolute -inset-2 rounded-full border border-[#10b981]/35 animate-pulse pointer-events-none" />
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="size-20 sm:size-24 rounded-full overflow-hidden border-2 border-foreground shadow-xl bg-card cursor-pointer hover:scale-105 transition-transform"
                  title="Change source item"
                >
                  <img
                    src={sourceItem.coverUrl}
                    alt={sourceItem.title}
                    className="w-full h-full object-cover"
                  />
                </button>
              </div>
              <span className="mt-2 px-3 py-0.5 rounded-full bg-card/90 backdrop-blur-md border border-border text-[11px] font-semibold text-foreground shadow-xs max-w-[160px] truncate">
                {sourceItem.title}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground mt-0.5">
                {sourceItem.mediaType} anchor
              </span>
            </div>

            {/* ORBITING TARGET SPHERES */}
            {bridges.map((node) => {
              const isHovered = hoveredId === node.id
              const isSaved = savedTitles.includes(node.title)
              const showBelow = node.y < 50
              return (
                <div
                  key={node.id}
                  style={{ left: `${node.x}%`, top: `${node.y}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                    isHovered ? "z-40" : "z-20"
                  }`}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId((prev) => (prev === node.id ? null : prev))}
                >
                  <div className="flex flex-col items-center">
                    <button
                      type="button"
                      onClick={() => {
                        if (hoveredId !== node.id) setHoveredId(node.id)
                        else handleHopToNode(node)
                      }}
                      className={`size-16 sm:size-20 rounded-full overflow-hidden border-2 shadow-lg transition-all cursor-pointer bg-card ${
                        isHovered
                          ? "border-[#10b981] scale-110"
                          : "border-border hover:border-foreground hover:scale-105"
                      }`}
                    >
                      <img
                        src={node.coverUrl}
                        alt={node.title}
                        className="w-full h-full object-cover"
                      />
                    </button>

                    <span className="mt-1.5 px-2.5 py-0.5 rounded-full bg-card/85 backdrop-blur-md border border-border text-[11px] font-semibold text-foreground max-w-[130px] truncate">
                      {node.title}
                    </span>
                    <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                      {node.mediaType} · {node.matchScore}%
                    </span>
                  </div>

                  <AnimatePresence>
                    {isHovered && (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.94, y: showBelow ? -6 : 6 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.94, y: showBelow ? -6 : 6 }}
                        transition={{ duration: 0.18 }}
                        className={`hidden sm:block absolute left-1/2 -translate-x-1/2 z-50 ${
                          showBelow ? "top-full mt-3" : "bottom-full mb-3"
                        }`}
                      >
                        <div className="w-[270px] rounded-2xl overflow-hidden shadow-2xl border border-border backdrop-blur-xl">
                          <div className="flex items-center gap-3 p-3 border-b border-border/60">
                            <img
                              src={node.coverUrl}
                              alt={node.title}
                              className="size-12 rounded-xl object-cover shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                {node.mediaType} • {node.matchScore}% Bridge
                              </div>
                              <div className="text-sm font-semibold text-foreground leading-tight truncate mt-0.5">
                                {node.title}
                              </div>
                              <div className="text-[11px] text-muted-foreground truncate">
                                {node.creator}
                              </div>
                            </div>
                          </div>
                          <div className="p-3 flex flex-col gap-2.5">
                            <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                              {node.reason}
                            </p>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleSaveBridge(node)}
                                className="flex-1 h-8 px-3 rounded-full bg-foreground text-background text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                              >
                                {isSaved ? (
                                  <Check className="size-3" />
                                ) : (
                                  <BookmarkPlus className="size-3" />
                                )}
                                <span>{isSaved ? "Saved" : "Save"}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleHopToNode(node)}
                                className="h-8 px-3 rounded-full border border-border bg-background hover:bg-secondary text-[11px] font-semibold text-foreground inline-flex items-center gap-1 cursor-pointer"
                                title="Re-center constellation on this item"
                              >
                                <span>Hop</span>
                                <ArrowRight className="size-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )
            })}

            <AnimatePresence>
              {activeHovered && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 12 }}
                  className="sm:hidden absolute inset-x-2 bottom-2 z-40 rounded-2xl border border-border bg-card/95 backdrop-blur-xl p-3.5 shadow-xl"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        {activeHovered.mediaType} · {activeHovered.matchScore}% Bridge
                      </span>
                      <h4 className="text-sm font-semibold text-foreground">
                        {activeHovered.title}
                      </h4>
                      <p className="text-xs text-muted-foreground">{activeHovered.creator}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setHoveredId(null)}
                      className="size-7 rounded-full hover:bg-secondary flex items-center justify-center text-muted-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-foreground/80 mt-2 line-clamp-2">
                    {activeHovered.reason}
                  </p>
                  <div className="flex items-center gap-2 mt-3">
                    <button
                      type="button"
                      onClick={() => handleSaveBridge(activeHovered)}
                      className="flex-1 h-8 rounded-full bg-foreground text-background text-xs font-semibold inline-flex items-center justify-center gap-1"
                    >
                      <BookmarkPlus className="size-3.5" />
                      <span>Save to Vault</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleHopToNode(activeHovered)}
                      className="h-8 px-3.5 rounded-full border border-border bg-background text-xs font-semibold text-foreground inline-flex items-center gap-1"
                    >
                      <span>Re-Center</span>
                      <ArrowRight className="size-3.5" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </div>

      {/* FLOATING PROMPT INPUT */}
      <div className="relative z-20 pt-1">
        <SoundtrackPromptInput
          phaseFilter={targetFormat}
          onPhaseFilterChange={(val: MediaType | "all") => setTargetFormat(val)}
          secondaryLabel="Target"
          secondaryHeading="Target Medium"
          secondaryOptions={formatOptions.map((o) => ({ id: o.id, name: o.label }))}
          generating={loading}
          onStop={() => setLoading(false)}
          placeholder={`Twist bridge from "${sourceItem.title}" (e.g. 'darker, faster pacing')...`}
          onSubmitPrompt={(prompt: string, attachments: SoundtrackAttachment[]) => {
            const note =
              attachments.length > 0
                ? `${prompt} [References: ${attachments.map((a) => a.name).join(", ")}]`
                : prompt
            runBridge(sourceItem, targetFormat, note)
          }}
        />
      </div>

      <BridgeSourceModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        library={library}
        activeSourceId={sourceItem.id}
        onSelectSource={setSourceItem}
        onCreateCustomSource={handleCreateCustomSource}
      />
    </div>
  )
}
