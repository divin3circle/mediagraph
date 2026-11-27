"use client"

import React, { useEffect, useMemo, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { useQuery } from "@tanstack/react-query"
import { BookmarkPlus, Check, Search } from "lucide-react"
import type { LibraryItem } from "@media-graph/shared"
import Ribbon from "@/components/ui/ribbon"
import { useAuth } from "@/hooks/useAuth"
import { useDebounce } from "@/hooks/useDebounce"
import { useToast } from "@/components/ui/ToastProvider"
import {
  subscribePlaylists,
  upsertLibraryItem,
  upsertPlaylist,
  type VaultPlaylist,
} from "@/lib/vaultStore"
import type {
  CatalogSearchCategory,
  CatalogSearchItem,
} from "@/app/api/catalog/search/route"

type CaptureCategory = Extract<CatalogSearchCategory, "all" | "movie" | "tv" | "track" | "book">

const CATEGORY_PILLS: Array<{ id: CaptureCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "movie", label: "Films" },
  { id: "tv", label: "TV" },
  { id: "track", label: "Music" },
  { id: "book", label: "Books" },
]

function formatTrackDuration(durationMs?: number): string {
  if (!durationMs || durationMs <= 0) return ""
  const totalSeconds = Math.round(durationMs / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${seconds.toString().padStart(2, "0")}`
}

export interface QuickCaptureModalProps {
  open: boolean
  onClose: () => void
}

export default function QuickCaptureModal({ open, onClose }: QuickCaptureModalProps) {
  const { user } = useAuth()
  const { showToast } = useToast()
  const uid = user?.uid ?? "guest"
  const [term, setTerm] = useState("")
  const [category, setCategory] = useState<CaptureCategory>("all")
  const [activeIndex, setActiveIndex] = useState(0)
  const [savedIds, setSavedIds] = useState<string[]>([])
  const debouncedTerm = useDebounce(term, 350)
  const listRef = useRef<HTMLDivElement>(null)

  const searchReady = debouncedTerm.trim().length >= 2

  const { data, isFetching } = useQuery<{ items: CatalogSearchItem[] }>({
    queryKey: ["quick-capture", category, debouncedTerm],
    enabled: open && searchReady,
    staleTime: 60_000,
    queryFn: async () => {
      const params = new URLSearchParams({
        category,
        q: debouncedTerm.trim(),
        page: "1",
      })
      if (category === "all") params.set("includeTracks", "1")
      const res = await fetch(`/api/catalog/search?${params.toString()}`)
      if (!res.ok) throw new Error("Failed to search catalog")
      return (await res.json()) as { items: CatalogSearchItem[] }
    },
  })

  const results = useMemo(
    () => (searchReady ? data?.items ?? [] : []),
    [data, searchReady],
  )

  useEffect(() => {
    setActiveIndex(0)
  }, [results])

  useEffect(() => {
    if (!open) {
      setTerm("")
      setCategory("all")
      setActiveIndex(0)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", handleEscape)
    return () => window.removeEventListener("keydown", handleEscape)
  }, [open, onClose])

  useEffect(() => {
    const activeRow = listRef.current?.querySelector(`[data-index="${activeIndex}"]`)
    activeRow?.scrollIntoView({ block: "nearest" })
  }, [activeIndex])

  const handleSave = (item: CatalogSearchItem) => {
    if (savedIds.includes(item.id)) return

    if (item.mediaType === "music") {
      const trackId = `tr-${item.canonicalId}`
      const unsub = subscribePlaylists(uid, (currentPlaylists) => {
        unsub()
        const targetId = "pl-quick-capture"
        const existingPl = currentPlaylists.find((p) => p.id === targetId)
        const newTrack = {
          id: trackId,
          title: item.title,
          artist: item.subtitle,
          duration: formatTrackDuration(item.durationMs),
          coverUrl: item.image,
          previewUrl: item.previewUrl,
        }
        const updatedPl: VaultPlaylist = existingPl
          ? {
              ...existingPl,
              tracks: existingPl.tracks.some((t) => t.id === trackId)
                ? existingPl.tracks
                : [newTrack, ...existingPl.tracks],
            }
          : {
              id: targetId,
              name: "Quick Captures",
              description: "Tracks saved from Quick Capture",
              vibeTag: "quick-capture",
              tracks: [newTrack],
            }
        void upsertPlaylist(uid, updatedPl)
      })
      setSavedIds((prev) => [...prev, item.id])
      showToast({ title: "Saved to Playlists", description: item.title, variant: "success" })
      return
    }

    const libraryItem: LibraryItem = {
      id: `capture-${item.canonicalId}`,
      canonicalId: item.canonicalId,
      title: item.title,
      mediaType: item.mediaType,
      creator: item.subtitle,
      coverUrl: item.image,
      releaseYear: item.year,
      vibeTags: ["quick-capture", item.badge.toLowerCase()],
      moodSummary: item.overview ?? "",
      pacing: "measured",
      inferenceSource: "cloud",
      curatorNote: "Captured via Quick Capture",
      createdAt: Date.now(),
    }
    void upsertLibraryItem(uid, libraryItem)
    setSavedIds((prev) => [...prev, item.id])
    showToast({
      title: item.mediaType === "book" ? "Saved to Reading List" : "Saved to Watchlist",
      description: item.title,
      variant: "success",
    })
  }

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      if (results.length > 0) setActiveIndex((prev) => (prev + 1) % results.length)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      if (results.length > 0) {
        setActiveIndex((prev) => (prev - 1 + results.length) % results.length)
      }
    } else if (e.key === "Enter") {
      e.preventDefault()
      const item = results[activeIndex]
      if (item) handleSave(item)
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 backdrop-blur-md p-4 pt-[12vh]"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="max-w-xl w-full rounded-[24px] border border-border bg-card shadow-2xl overflow-hidden"
          >
            <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
              <Search className="size-4 shrink-0 text-muted-foreground" />
              <input
                autoFocus
                type="text"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Search films, tracks, and books..."
                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto border-b border-border px-4 py-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {CATEGORY_PILLS.map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setCategory(pill.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    category === pill.id
                      ? "bg-foreground text-background"
                      : "bg-secondary text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div ref={listRef} className="max-h-[50vh] overflow-y-auto p-2">
              {!searchReady ? (
                <div className="py-10 text-center text-xs text-muted-foreground">
                  Type at least 2 characters to search
                </div>
              ) : isFetching ? (
                <div className="flex items-center justify-center gap-2.5 py-10">
                  <Ribbon size={18} />
                  <span className="text-xs text-muted-foreground">Searching...</span>
                </div>
              ) : results.length === 0 ? (
                <div className="py-10 text-center text-xs text-muted-foreground">
                  No results for &quot;{debouncedTerm.trim()}&quot;
                </div>
              ) : (
                results.map((item, idx) => {
                  const isSaved = savedIds.includes(item.id)
                  return (
                    <div
                      key={`${item.id}-${idx}`}
                      data-index={idx}
                      role="button"
                      tabIndex={-1}
                      onClick={() => handleSave(item)}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors ${
                        idx === activeIndex ? "bg-secondary/70" : ""
                      }`}
                    >
                      <img
                        src={item.image}
                        alt={item.title}
                        className="size-10 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium truncate">{item.title}</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {item.subtitle}
                          {item.year ? ` · ${item.year}` : ""}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {item.badge}
                      </span>
                      <button
                        type="button"
                        disabled={isSaved}
                        onClick={(e) => {
                          e.stopPropagation()
                          handleSave(item)
                        }}
                        aria-label={isSaved ? `${item.title} saved` : `Save ${item.title}`}
                        className={`flex size-8 shrink-0 items-center justify-center rounded-full transition-colors ${
                          isSaved
                            ? "cursor-default bg-emerald-500/15 text-emerald-500"
                            : "cursor-pointer bg-secondary text-muted-foreground hover:bg-secondary/80 hover:text-foreground"
                        }`}
                      >
                        {isSaved ? (
                          <Check className="size-3.5" />
                        ) : (
                          <BookmarkPlus className="size-3.5" />
                        )}
                      </button>
                    </div>
                  )
                })
              )}
            </div>

            <div className="border-t border-border px-4 py-2 text-[10px] text-muted-foreground">
              ↑↓ Navigate · ↵ Save · Esc Close
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
