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
  extractMediaFromRawInput,
  type CrossMediaMatch,
  type LibraryItem,
  type MediaType,
} from "@media-graph/shared"
import { useThemeMode } from "@/hooks/useThemeMode"
import { useAuth } from "@/hooks/useAuth"
import { useAppConfig } from "@/hooks/useAppConfig"
import { subscribeLibrary, upsertLibraryItem } from "@/lib/vaultStore"
import { fetchVectorRecommendations } from "@/lib/recommendClient"
import { getCachedGeneration, setCachedGeneration } from "@/lib/generationCache"
import {
  consumeQuotaOp,
  DailyQuotaError,
  QUOTA_DENIED_DESCRIPTION,
  QUOTA_DENIED_TITLE,
  newOperationId,
} from "@/lib/dailyQuota"
import { getFirebaseServices } from "@/lib/firebase"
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

const TILE_COLORS = [
  "bg-emerald-600",
  "bg-indigo-600",
  "bg-rose-600",
  "bg-amber-600",
  "bg-cyan-600",
  "bg-violet-600",
]

function tileColorFor(title: string): string {
  let hash = 0
  for (let i = 0; i < title.length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) % 997
  }
  return TILE_COLORS[hash % TILE_COLORS.length]
}

function CoverOrTile({
  url,
  title,
  className,
}: {
  url: string
  title: string
  className: string
}) {
  if (url) {
    return <img src={url} alt={title} className={`${className} object-cover`} />
  }
  return (
    <div
      aria-label={title}
      className={`${className} ${tileColorFor(title)} text-white flex items-center justify-center font-bold uppercase`}
    >
      {title.trim().charAt(0) || "?"}
    </div>
  )
}

async function enrichCover(
  title: string,
  mediaType: MediaType,
): Promise<string | null> {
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
  return null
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
  const { config } = useAppConfig()
  const [library, setLibrary] = useState<LibraryItem[]>([])
  const [sourceItem, setSourceItem] = useState<LibraryItem | null>(null)
  const [targetFormat, setTargetFormat] = useState<MediaType | "all">("all")
  const [bridges, setBridges] = useState<BridgeNode[]>([])
  const [loading, setLoading] = useState(false)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [savedTitles, setSavedTitles] = useState<string[]>([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [aiFallback, setAiFallback] = useState(false)
  const [lastInferenceSource, setLastInferenceSource] = useState<"on-device" | "cloud">("cloud")

  useEffect(() => {
    return subscribeLibrary(user?.uid, (items) => {
      setLibrary(items)
      setSourceItem((prev) => (prev === null && items.length > 0 ? items[0] : prev))
    })
  }, [user?.uid])

  const runBridge = async (item: LibraryItem | null, format: MediaType | "all", twist?: string) => {
    if (!item) return
    const cacheKey = `${item.id}::${format}`
    if (!twist) {
      const cached = await getCachedGeneration<BridgeNode[]>(user?.uid, "bridge", cacheKey)
      if (cached && cached.length > 0) {
        setBridges(cached)
        setAiFallback(false)
        return
      }
    }

    const routingMode = config.defaultRoutingMode
    if (routingMode === "prefer_cloud") {
      try {
        await consumeQuotaOp(user?.uid, newOperationId())
      } catch (err) {
        if (err instanceof DailyQuotaError) {
          onNotify(`${QUOTA_DENIED_TITLE} - ${QUOTA_DENIED_DESCRIPTION}`)
        }
        return
      }
    }

    setLoading(true)
    setHoveredId(null)
    try {
      const res = await fetchVectorRecommendations({
        sourceItem: item,
        targetFormat: format,
        routingMode,
        tweakNote: twist,
        preferLocalScoring: routingMode === "prefer_on_device",
      })
      setAiFallback(res.usedFallback)
      setLastInferenceSource(res.inferenceSource)
      const topMatches = res.matches.slice(0, 4)
      const covers = await Promise.all(
        topMatches.map((m) => enrichCover(m.title, m.mediaType)),
      )
      const nodes: BridgeNode[] = topMatches.map((m, idx) => {
        const pos = ORBIT_POSITIONS[idx % ORBIT_POSITIONS.length]
        return {
          ...m,
          id: `br-${item.id}-${idx}-${Date.now()}`,
          coverUrl: covers[idx] ?? "",
          x: pos.x,
          y: pos.y,
        }
      })
      setBridges(nodes)
      if (!twist) {
        await setCachedGeneration(user?.uid, "bridge", cacheKey, nodes)
      }
      if (twist) onNotify(`Twisted bridge from "${item.title}"`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void runBridge(sourceItem, targetFormat)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceItem?.id, targetFormat])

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
      inferenceSource: lastInferenceSource,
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
      inferenceSource: lastInferenceSource,
      createdAt: Date.now(),
    })
    onNotify(`Re-centered bridge on "${node.title}"`)
  }

  const handleCreateCustomSource = async (title: string, mediaType: MediaType) => {
    const id = `custom-${Date.now()}`
    const { app } = getFirebaseServices()
    const extracted = await extractMediaFromRawInput(
      `${title} (${mediaType})`,
      app,
      "prefer_cloud",
    )
    const payload = extracted.data
    const initial: LibraryItem = {
      id,
      canonicalId: `custom-${mediaType}-${Date.now()}`,
      title: payload.title && payload.title !== "Untitled Discovery" ? payload.title : title,
      creator: payload.creator || "Unknown Creator",
      mediaType: payload.mediaType || mediaType,
      coverUrl: "",
      vibeTags: payload.vibeTags?.length
        ? payload.vibeTags
        : ["atmospheric", "immersive", "emotional-resonance"],
      moodSummary: payload.moodSummary || `Cross-media emotional DNA extracted from ${title}.`,
      curatorNote: extracted.telemetry.usedFallback
        ? "Custom bridge anchor (offline extraction)"
        : "Custom bridge anchor",
      pacing: payload.pacing || "measured",
      inferenceSource: extracted.telemetry.source,
      createdAt: Date.now(),
    }
    setSourceItem(initial)
    const realCover = await enrichCover(initial.title, initial.mediaType)
    if (realCover) {
      setSourceItem((prev) => (prev?.id === id ? { ...prev, coverUrl: realCover } : prev))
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
          {sourceItem ? (
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-2 pl-1.5 pr-3.5 py-1.5 rounded-full bg-card/90 backdrop-blur-md border border-border text-xs font-semibold text-foreground hover:bg-secondary transition-colors cursor-pointer shadow-xs"
            >
              <CoverOrTile
                url={sourceItem.coverUrl}
                title={sourceItem.title}
                className="size-6 rounded-full shrink-0"
              />
              <span className="text-muted-foreground font-medium hidden sm:inline">From:</span>
              <span className="max-w-[140px] truncate">{sourceItem.title}</span>
              <ChevronDown className="size-3.5 text-muted-foreground" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-card/90 backdrop-blur-md border border-border text-xs font-semibold text-foreground hover:bg-secondary transition-colors cursor-pointer shadow-xs"
            >
              <Compass className="size-3.5 text-muted-foreground" />
              Choose Anchor
            </button>
          )}

          {aiFallback && (
            <span
              className="h-7 px-2.5 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10.5px] font-medium inline-flex items-center"
              title="AI engine unreachable, bridges came from the built-in catalog"
            >
              Built-in catalog
            </span>
          )}

          <button
            type="button"
            onClick={() => runBridge(sourceItem, targetFormat)}
            disabled={loading || !sourceItem}
            className="size-8 rounded-full border border-border bg-card/90 backdrop-blur-md text-foreground hover:bg-secondary flex items-center justify-center cursor-pointer disabled:opacity-40"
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
              title={
                sourceItem
                  ? "No bridges found for this filter"
                  : library.length === 0
                    ? "Your Vault is empty"
                    : "Pick an anchor to open bridges"
              }
              description={
                sourceItem
                  ? "Try switching the target format or choosing a different anchor item."
                  : library.length === 0
                    ? "Save a film, book, or album with Smart Capture (or press Cmd+K), then bridge outward from it."
                    : "Choose any saved item and this constellation maps what it connects to across formats."
              }
              actionLabel={sourceItem || library.length > 0 ? "Choose Anchor" : undefined}
              onAction={
                sourceItem || library.length > 0 ? () => setPickerOpen(true) : undefined
              }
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
            {sourceItem && (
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
                  <CoverOrTile
                    url={sourceItem.coverUrl}
                    title={sourceItem.title}
                    className="w-full h-full"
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
            )}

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
                      <CoverOrTile
                        url={node.coverUrl}
                        title={node.title}
                        className="w-full h-full"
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
                            <CoverOrTile
                              url={node.coverUrl}
                              title={node.title}
                              className="size-12 rounded-xl shrink-0"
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
          placeholder={
            sourceItem
              ? `Twist bridge from "${sourceItem.title}" (e.g. 'darker, faster pacing')...`
              : "Choose an anchor above, or type a title here to bridge from it..."
          }
          onSubmitPrompt={(prompt: string, attachments: SoundtrackAttachment[]) => {
            const note =
              attachments.length > 0
                ? `${prompt} [References: ${attachments.map((a) => a.name).join(", ")}]`
                : prompt
            if (sourceItem) {
              void runBridge(sourceItem, targetFormat, note)
            } else {
              void handleCreateCustomSource(prompt, "movie")
              onNotify(`Bridging from "${prompt}"`)
            }
          }}
        />
      </div>

      <BridgeSourceModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        library={library}
        activeSourceId={sourceItem?.id ?? ""}
        onSelectSource={setSourceItem}
        onCreateCustomSource={handleCreateCustomSource}
      />
    </div>
  )
}
