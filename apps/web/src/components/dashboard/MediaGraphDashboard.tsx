"use client"

import React, { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AnimatePresence, motion } from "framer-motion"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import {
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Headphones,
  Heart,
  Layers,
  MessageSquare,
  Moon,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  Sun,
  User,
  Users,
} from "lucide-react"
import type { LibraryItem } from "@media-graph/shared"
import { NotchNav, type NotchItemData } from "@/components/ui/adaptive-notch-navigation-bar"
import GlideSelect from "@/components/ui/GlideSelect"
import Ribbon from "@/components/ui/ribbon"
import { useThemeMode } from "@/hooks/useThemeMode"
import { useAppConfig } from "@/hooks/useAppConfig"
import { useAuth } from "@/hooks/useAuth"
import { useToast } from "@/components/ui/ToastProvider"
import { readStorageJson, STORAGE_KEYS, writeStorageJson } from "@/lib/storage"
import {
  computeSeedHash,
  getCachedForYou,
  getForYouEngagement,
  saveForYouEngagement,
  type ForYouCacheBundle,
} from "@/lib/forYouCache"
import {
  DailyQuotaError,
  QUOTA_DENIED_DESCRIPTION,
  QUOTA_DENIED_TITLE,
} from "@/lib/dailyQuota"
import { generateForYouBundle } from "@/lib/forYouRouter"
import {
  removeLibraryItem,
  subscribePlaylists,
  upsertLibraryItem,
  upsertPlaylist,
} from "@/lib/vaultStore"
import type { ForYouRecommendation } from "@/mock/forYouData"
import VaultView from "./VaultView"
import SoundtracksView from "./SoundtracksView"
import CirclesView from "./CirclesView"
import BridgesView from "./BridgesView"
import QuickCaptureModal from "./QuickCaptureModal"

export type { ForYouRecommendation }
const DASHBOARD_NOTCH_ITEMS: NotchItemData[] = [
  { id: "foryou", label: "For You", icon: Sparkles, badge: "AI" },
  { id: "vault", label: "My Vault", icon: Layers },
  { id: "soundtracks", label: "Soundtracks", icon: Headphones },
  { id: "circles", label: "Social Circles", icon: Users },
  { id: "bridges", label: "Vibe Bridges", icon: Compass },
]

function ForYouBentoSkeleton() {
  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3.5 min-h-[540px] md:min-h-[680px] animate-pulse">
      {/* Left Column Skeleton */}
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col gap-3.5 order-2 lg:order-1">
        <div className="grid grid-cols-12 gap-3 min-h-[170px] sm:min-h-[190px]">
          <div className="col-span-7 sm:col-span-8 rounded-[24px] sm:rounded-[26px] bg-card border border-border p-4 flex flex-col justify-between">
            <div className="flex items-center gap-1.5">
              <div className="h-5 w-16 rounded-full bg-secondary" />
              <div className="h-5 w-20 rounded-full bg-secondary" />
            </div>
            <div className="h-5 w-32 rounded-full bg-secondary" />
          </div>
          <div className="col-span-5 sm:col-span-4 flex flex-col gap-3">
            <div className="flex-1 rounded-[22px] sm:rounded-[24px] bg-card border border-border p-3 flex flex-col items-center justify-center gap-2">
              <div className="h-8 w-16 rounded-lg bg-secondary" />
              <div className="h-3 w-20 rounded bg-secondary" />
            </div>
            <div className="flex-1 rounded-[22px] sm:rounded-[24px] bg-card border border-border p-3 flex items-center justify-center">
              <div className="h-7 w-16 rounded bg-secondary" />
            </div>
          </div>
        </div>

        <div className="flex-1 rounded-[28px] bg-card border border-border p-6 sm:p-7 flex flex-col justify-between min-h-[340px]">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="h-3 w-28 rounded bg-secondary" />
              <div className="h-5 w-16 rounded-full bg-secondary" />
            </div>
            <div className="h-9 w-3/4 rounded-xl bg-secondary" />
            <div className="space-y-2 pt-2">
              <div className="h-3.5 w-full rounded bg-secondary" />
              <div className="h-3.5 w-11/12 rounded bg-secondary" />
              <div className="h-3.5 w-4/5 rounded bg-secondary" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 my-5">
            <div className="sm:col-span-5 space-y-2">
              <div className="h-3 w-20 rounded bg-secondary" />
              <div className="h-3.5 w-28 rounded bg-secondary" />
              <div className="h-3.5 w-24 rounded bg-secondary" />
              <div className="h-3.5 w-28 rounded bg-secondary" />
            </div>
            <div className="sm:col-span-7 flex gap-2.5">
              <div className="w-22 h-20 rounded-[22px] bg-secondary" />
              <div className="flex-1 h-20 rounded-[22px] bg-secondary" />
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <div className="h-9 w-36 rounded-full bg-secondary" />
            <div className="h-4 w-16 rounded bg-secondary" />
          </div>
        </div>
      </div>

      {/* Right Column Poster Skeleton */}
      <div className="lg:col-span-6 xl:col-span-7 order-1 lg:order-2 rounded-[28px] bg-card border border-border min-h-[460px] md:min-h-[680px] lg:min-h-full p-5 flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <div className="h-8 w-28 rounded-full bg-secondary" />
          <div className="flex gap-2">
            <div className="size-9 rounded-full bg-secondary" />
            <div className="size-9 rounded-full bg-secondary" />
          </div>
        </div>
        <div className="flex items-end justify-between gap-4">
          <div className="h-10 w-40 rounded-full bg-secondary" />
          <div className="h-10 w-32 rounded-full bg-secondary" />
        </div>
      </div>
    </div>
  )
}

export default function MediaGraphDashboard() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { user, profile, loading: authLoading, isAdmin, signOut } = useAuth()
  const { isDark: dark, toggleTheme } = useThemeMode()
  const { config, updateConfig, resetWorkspace } = useAppConfig()
  const { showToast: showHaloToast } = useToast()
  const [activeNavId, setActiveNavId] = useState<string>("foryou")
  const [captureOpen, setCaptureOpen] = useState(false)
  const [workspaceVersion, setWorkspaceVersion] = useState(0)
  const [formatFilter, setFormatFilter] = useState<"all" | "movie" | "book" | "music">("all")
  const [currentIndex, setCurrentIndex] = useState<number>(0)

  // Engagement states per item ID (persisted to localStorage + Firestore)
  const [likedIds, setLikedIds] = useState<string[]>([])
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([])
  const [savedListIds, setSavedListIds] = useState<string[]>([])
  const [playingId, setPlayingId] = useState<string | null>(null)
  const [commentOpen, setCommentOpen] = useState<boolean>(false)
  const [commentsByItem, setCommentsByItem] = useState<Record<string, string[]>>({})
  const [newComment, setNewComment] = useState<string>("")

  const uid = user?.uid ?? "guest"

  useEffect(() => {
    if (authLoading) return
    let active = true
    void getForYouEngagement(uid).then((eng) => {
      if (!active) return
      setLikedIds(eng.likedIds)
      setBookmarkedIds(eng.bookmarkedIds)
      setSavedListIds(eng.savedListIds)
      setCommentsByItem(eng.commentsByItem)
    })
    return () => {
      active = false
    }
  }, [uid, authLoading])

  const persistEngagement = (patch: Partial<{
    likedIds: string[]
    bookmarkedIds: string[]
    savedListIds: string[]
    commentsByItem: Record<string, string[]>
  }>) => {
    void saveForYouEngagement(uid, {
      likedIds: patch.likedIds ?? likedIds,
      bookmarkedIds: patch.bookmarkedIds ?? bookmarkedIds,
      savedListIds: patch.savedListIds ?? savedListIds,
      commentsByItem: patch.commentsByItem ?? commentsByItem,
    })
  }

  const showToast = (msg: string) => {
    showHaloToast({ title: msg, variant: "default" })
  }

  useEffect(() => {
    const handleQuickCaptureKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setCaptureOpen((v) => !v)
      }
    }
    window.addEventListener("keydown", handleQuickCaptureKey)
    return () => window.removeEventListener("keydown", handleQuickCaptureKey)
  }, [])

  const seedContext = useMemo(() => {
    const library = readStorageJson<LibraryItem[]>(STORAGE_KEYS.LIBRARY, [])
    const onboardingSeeds = library.filter((item) =>
      item.vibeTags?.includes("onboarding-seed"),
    )
    const activeSeeds = (onboardingSeeds.length > 0 ? onboardingSeeds : library).slice(0, 8)
    const seeds = activeSeeds.map((s) => ({
      title: s.title,
      creator: s.creator,
      mediaType: s.mediaType,
    }))
    const connectedPlatforms = profile?.connectedPlatforms ?? []
    const seedHash = computeSeedHash(seeds, connectedPlatforms)
    return { seeds, connectedPlatforms, seedHash }
  }, [profile?.connectedPlatforms, workspaceVersion])

  const {
    data: forYouBundle,
    isLoading: isForYouLoading,
    isFetching: isForYouFetching,
  } = useQuery<ForYouCacheBundle>({
    queryKey: ["for-you", uid],
    enabled: !authLoading,
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    queryFn: async () => {
      const cached = await getCachedForYou(uid, seedContext.seedHash)
      if (cached) return cached

      try {
        return await generateForYouBundle({
          uid,
          seedHash: seedContext.seedHash,
          seeds: seedContext.seeds,
          connectedPlatforms: seedContext.connectedPlatforms,
          plan: profile?.plan ?? "explorer",
          routingMode: config.defaultRoutingMode,
        })
      } catch (err) {
        if (err instanceof DailyQuotaError) {
          showToast(`${QUOTA_DENIED_TITLE} - ${QUOTA_DENIED_DESCRIPTION}`)
        }
        return {
          uid,
          seedHash: seedContext.seedHash,
          items: [],
          source: "fallback" as const,
          generatedAt: Date.now(),
        }
      }
    },
  })

  const refreshForYouMutation = useMutation({
    mutationFn: async () =>
      generateForYouBundle({
        uid,
        seedHash: seedContext.seedHash,
        seeds: seedContext.seeds,
        connectedPlatforms: seedContext.connectedPlatforms,
        plan: profile?.plan ?? "explorer",
        routingMode: config.defaultRoutingMode,
      }),
    onSuccess: (bundle) => {
      queryClient.setQueryData(["for-you", uid], bundle)
      setCurrentIndex(0)
      if (bundle.source === "on-device-nano") {
        showToast("Refreshed locally with On-Device Gemini Nano")
      } else if (bundle.source === "local-graph") {
        showToast("Refreshed using Local Taste Graph")
      } else {
        showToast("Curated a fresh For You mix with Cloud AI")
      }
    },
    onError: (err) => {
      if (err instanceof DailyQuotaError) {
        showToast(`${QUOTA_DENIED_TITLE} - ${QUOTA_DENIED_DESCRIPTION}`)
        return
      }
      showToast("Could not refresh right now — keeping your cached picks")
    },
  })

  const activeForYouPool = useMemo(
    () => forYouBundle?.items ?? [],
    [forYouBundle],
  )

  const filteredItems = useMemo(() => {
    if (activeForYouPool.length === 0) return []
    if (formatFilter === "all") {
      const preferred = activeForYouPool.filter((item) =>
        config.preferredFormats.includes(item.mediaType),
      )
      return preferred.length > 0 ? preferred : activeForYouPool
    }
    const byFormat = activeForYouPool.filter((item) => item.mediaType === formatFilter)
    return byFormat.length > 0 ? byFormat : activeForYouPool
  }, [activeForYouPool, formatFilter, config.preferredFormats])

  const activeItem = filteredItems[currentIndex % Math.max(1, filteredItems.length)] ?? null

  const handlePrev = () => {
    if (filteredItems.length === 0) return
    setCurrentIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length)
  }

  const handleNext = () => {
    if (filteredItems.length === 0) return
    setCurrentIndex((prev) => (prev + 1) % filteredItems.length)
  }

  const toggleLike = (id: string, title: string) => {
    const exists = likedIds.includes(id)
    const next = exists ? likedIds.filter((x) => x !== id) : [...likedIds, id]
    setLikedIds(next)
    persistEngagement({ likedIds: next })
    if (!exists) showToast(`Liked "${title}" — Taste Graph updated`)
  }

  const toggleBookmark = (item: ForYouRecommendation) => {
    const exists = bookmarkedIds.includes(item.id)
    const next = exists
      ? bookmarkedIds.filter((x) => x !== item.id)
      : [...bookmarkedIds, item.id]
    setBookmarkedIds(next)
    persistEngagement({ bookmarkedIds: next })
    if (!exists) {
      void upsertLibraryItem(uid, {
        id: `vault-${item.id}`,
        canonicalId: item.id,
        title: item.title,
        creator: item.creatorName,
        mediaType: item.mediaType,
        coverUrl: item.heroImage,
        vibeTags: [item.eyebrow.toLowerCase(), "for-you"],
        moodSummary: item.synopsis,
        curatorNote: item.matchReason,
        pacing: "measured",
        inferenceSource: "cloud",
        createdAt: Date.now(),
      })
      showToast(`Saved "${item.title}" to your Taste Vault`)
    }
  }

  const toggleSavedList = (item: ForYouRecommendation) => {
    const exists = savedListIds.includes(item.id)
    const next = exists
      ? savedListIds.filter((x) => x !== item.id)
      : [...savedListIds, item.id]
    setSavedListIds(next)
    persistEngagement({ savedListIds: next })
    if (!exists) {
      void upsertLibraryItem(uid, {
        id: `vault-${item.id}`,
        canonicalId: item.id,
        title: item.title,
        creator: item.creatorName,
        mediaType: item.mediaType,
        coverUrl: item.heroImage,
        vibeTags: [item.eyebrow.toLowerCase(), "for-you"],
        moodSummary: item.synopsis,
        curatorNote: item.matchReason,
        pacing: "measured",
        inferenceSource: "cloud",
        createdAt: Date.now(),
      })

      if (item.mediaType === "music") {
        const trackId = `tr-${item.id}`
        const unsub = subscribePlaylists(uid, (currentPlaylists) => {
          unsub()
          const targetId = "pl-for-you-saved"
          const existingPl = currentPlaylists.find((p) => p.id === targetId)
          const newTrack = {
            id: trackId,
            title: item.title,
            artist: item.creatorName,
            duration: item.playDuration || "3:42",
            coverUrl: item.heroImage,
          }
          const updatedPl = existingPl
            ? {
                ...existingPl,
                tracks: existingPl.tracks.some((t) => t.id === trackId)
                  ? existingPl.tracks
                  : [newTrack, ...existingPl.tracks],
              }
            : {
                id: targetId,
                name: "For You Saved Music",
                description: "Albums & tracks saved from your personalized For You mix.",
                vibeTag: "for-you",
                tracks: [newTrack],
              }
          void upsertPlaylist(uid, updatedPl)
        })
      }
    } else {
      void removeLibraryItem(uid, `vault-${item.id}`)
    }
    showToast(exists ? `Removed "${item.title}"` : `✓ ${item.addedButtonLabel}: "${item.title}"`)
  }

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeItem || !newComment.trim()) return
    const nextComments = {
      ...commentsByItem,
      [activeItem.id]: [...(commentsByItem[activeItem.id] || []), newComment.trim()],
    }
    setCommentsByItem(nextComments)
    persistEngagement({ commentsByItem: nextComments })
    setNewComment("")
    showToast("Curator note saved")
  }

  const getContextActionUrl = (item: ForYouRecommendation) => {
    if (item.mediaType === "movie") {
      return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${item.title} ${item.creatorName} official trailer`)}`
    }
    if (item.mediaType === "music") {
      return `https://music.apple.com/us/search?term=${encodeURIComponent(`${item.title} ${item.creatorName}`)}`
    }
    return `https://www.goodreads.com/search?q=${encodeURIComponent(`${item.title} ${item.creatorName}`)}`
  }

  const LogoSlot = (
    <Link href="/" className="flex items-center gap-2 h-8.5">
      <span className="hidden sm:inline text-xs sm:text-sm font-bold tracking-tight">
        Media Graph
      </span>
    </Link>
  )

  const handleProfileAction = async (action: string) => {
    if (action === "settings") {
      router.push("/profile")
    } else if (action === "admin") {
      router.push("/admin")
    } else if (action === "pricing") {
      router.push("/pricing")
    } else if (action === "signout") {
      await signOut()
      router.replace("/signin")
    }
  }

  const RightContentSlot = (
    <div className="flex items-center gap-1.5 sm:gap-2 h-8.5">
      <button
        type="button"
        onClick={() => setCaptureOpen(true)}
        aria-label="Quick search"
        className="flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-zinc-800 px-2.5 text-zinc-200 hover:bg-zinc-700 dark:bg-zinc-300 dark:text-zinc-900 transition-colors"
      >
        <Search className="size-3.5" />
        <kbd className="hidden sm:inline-flex text-[10px] font-semibold leading-none">⌘K</kbd>
      </button>

      <button
        type="button"
        onClick={toggleTheme}
        aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
        className="flex size-7 cursor-pointer items-center justify-center rounded-full bg-zinc-800 text-zinc-200 hover:bg-zinc-700 dark:bg-zinc-300 dark:text-zinc-900 transition-colors"
      >
        {dark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
      </button>

      <GlideSelect
        ariaLabel="Account menu"
        iconOnly
        hideSelectedCheck
        size="sm"
        align="right"
        menuWidth={196}
        radius={14}
        surfaceColor={dark ? "#d4d4d8" : "#27272a"}
        highlightColor={dark ? "#a1a1aa" : "#3f3f46"}
        textColor={dark ? "#18181b" : "#f4f4f5"}
        accentColor="#10b981"
        triggerContent={
          user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={profile?.displayName || user.displayName || "Profile"}
              className="size-full rounded-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <User className="size-3.5" />
          )
        }
        options={[
          { value: "settings", label: "Account Settings", tag: profile?.displayName?.split(" ")[0] || "Prefs" },
          ...(isAdmin
            ? [{ value: "admin", label: "Admin Panel", tag: "Beta" }]
            : []),
          { value: "pricing", label: "Pricing & Plan", tag: profile?.plan === "pro" ? "Pro" : "Free" },
          { value: "signout", label: "Sign Out" },
        ]}
        onChange={handleProfileAction}
      />
    </div>
  )

  const isLiked = activeItem ? likedIds.includes(activeItem.id) : false
  const isBookmarked = activeItem ? bookmarkedIds.includes(activeItem.id) : false
  const isInList = activeItem ? savedListIds.includes(activeItem.id) : false
  const isPlaying = activeItem ? playingId === activeItem.id : false
  const itemComments = activeItem ? commentsByItem[activeItem.id] || [] : []

  return (
    <NotchNav
      mode="overlay"
      items={DASHBOARD_NOTCH_ITEMS}
      activeId={activeNavId}
      position="top"
      logo={LogoSlot}
      rightContent={RightContentSlot}
      onActiveChange={setActiveNavId}
    >
      <div className="min-h-dvh w-full bg-background text-foreground antialiased pt-17.5 pb-14 px-3 sm:px-4 md:px-6">
        <div className="w-full max-w-[1380px] mx-auto min-w-0 flex flex-col justify-between py-2 sm:py-3">
        {activeNavId === "vault" ? (
          <VaultView key={`vault-${workspaceVersion}`} onNotify={showToast} />
        ) : activeNavId === "soundtracks" ? (
          <SoundtracksView
            key={`soundtracks-${workspaceVersion}`}
            onNotify={showToast}
            defaultRoutingMode={config.defaultRoutingMode}
            autoplaySpheres={config.autoplaySpheres}
          />
        ) : activeNavId === "circles" ? (
          <CirclesView key={`circles-${workspaceVersion}`} onNotify={showToast} />
        ) : activeNavId === "bridges" ? (
          <BridgesView key={`bridges-${workspaceVersion}`} onNotify={showToast} />
        ) : (
          <>
            {/* Top Filter & Navigation Sub-Bar */}
        <div className="flex flex-wrap items-center mt-2 md:mt-24 justify-between gap-3 mb-3 px-1">
          <div className="flex items-center gap-1.5 overflow-x-auto touch-pan-x max-w-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {(
              [
                { id: "all", label: "All For You" },
                { id: "movie", label: "Movies" },
                { id: "book", label: "Books" },
                { id: "music", label: "Music" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFormatFilter(tab.id)
                  setCurrentIndex(0)
                }}
                className={`shrink-0 whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  formatFilter === tab.id
                    ? "bg-foreground text-background"
                    : "bg-foreground/6 text-muted-foreground hover:text-foreground"
                }`}
              >
                {tab.label}
              </button>
            ))}

            <span className="hidden md:inline-flex items-center gap-1.5 ml-2 text-xs text-muted-foreground">
              {isForYouLoading || refreshForYouMutation.isPending ? (
                <>
                  <Ribbon size={14} />
                  <span>Curating your personal taste graph…</span>
                </>
              ) : activeItem ? (
                <>• {activeItem.matchReason}</>
              ) : (
                <span>Save films, books & music to your Vault to start the curation</span>
              )}
            </span>
          </div>

          {/* Item Switcher Thumbnails + Refresh + Arrows */}
          <div className="flex items-center gap-2">
            {!isForYouLoading && !refreshForYouMutation.isPending && (
              <div className="hidden sm:flex items-center gap-1.5 mr-1">
                {filteredItems.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    title={item.title}
                    className={`relative h-7 rounded-full overflow-hidden transition-all cursor-pointer border ${
                      idx === currentIndex % filteredItems.length
                        ? "w-14 border-foreground ring-2 ring-foreground/20"
                        : "w-7 border-transparent opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img src={item.heroImage} alt={item.title} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => refreshForYouMutation.mutate()}
              disabled={refreshForYouMutation.isPending || isForYouFetching}
              title="Refresh AI For You Mix"
              aria-label="Refresh AI For You Mix"
              className="size-8 rounded-full border border-border bg-card flex items-center justify-center hover:bg-secondary transition-colors cursor-pointer disabled:opacity-50"
            >
              {refreshForYouMutation.isPending ? (
                <Ribbon size={14} />
              ) : (
                <RefreshCw className="size-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={handlePrev}
              disabled={filteredItems.length <= 1}
              aria-label="Previous recommendation"
              className="size-8 rounded-full border border-border bg-card flex items-center justify-center hover:bg-secondary transition-colors cursor-pointer disabled:opacity-40"
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              disabled={filteredItems.length <= 1}
              aria-label="Next recommendation"
              className="size-8 rounded-full border border-border bg-card flex items-center justify-center hover:bg-secondary transition-colors cursor-pointer disabled:opacity-40"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>

        {/* ================================================================= */}
        {/* MAIN EDITORIAL BENTO SHOWCASE (Media Image Left, Details Right)   */}
        {/* ================================================================= */}
        {isForYouLoading || refreshForYouMutation.isPending || filteredItems.length === 0 ? (
          <ForYouBentoSkeleton />
        ) : (
        <AnimatePresence mode="wait">
          <motion.div
            key={activeItem.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3.5 min-h-[540px] md:min-h-[680px]"
          >
            {/* ------------------------------------------------------------- */}
            {/* LEFT COLUMN: BENTO DETAILS STACK (Choreographed Blur + Rise)  */}
            {/* ------------------------------------------------------------- */}
            <div className="lg:col-span-6 xl:col-span-5 flex flex-col gap-3.5 order-2 lg:order-1">
              {/* TOP ROW: Context Banner Card + 2 Stacked Score Tiles */}
              <div className="grid grid-cols-12 gap-3 min-h-[170px] sm:min-h-[190px]">
                {/* Context / Secondary Scene Card */}
                <motion.div
                  initial={{ opacity: 0, y: 18, filter: "blur(8px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  transition={{ duration: 0.55, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
                  className="col-span-7 sm:col-span-8 relative rounded-[24px] sm:rounded-[26px] overflow-hidden bg-zinc-900 group min-h-[170px]"
                >
                  <img
                    src={activeItem.contextImage}
                    alt={activeItem.title + " context"}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/25" />

                  {/* Top Duration & Platform Pills */}
                  <div className="absolute top-3.5 left-3.5 flex items-center gap-1.5">
                    <span
                      style={{ backgroundColor: activeItem.cardAccentBg }}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-white"
                    >
                      {activeItem.durationPill}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/90 text-zinc-900">
                      {activeItem.platformPill}
                    </span>
                  </div>

                  {/* Bottom Context Action Link */}
                  <a
                    href={getContextActionUrl(activeItem)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="absolute bottom-3.5 left-3.5 inline-flex items-center gap-2.5 text-white text-sm sm:text-base font-medium hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    <span>{activeItem.contextActionLabel}</span>
                    <span className="size-7 rounded-full border border-white/75 flex items-center justify-center">
                      <ArrowUpRight className="size-3.5" />
                    </span>
                  </a>
                </motion.div>

                {/* Right Stacked Score Tiles */}
                <div className="col-span-5 sm:col-span-4 flex flex-col gap-3">
                  {/* Top Tile: AI Match % + Rating */}
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 14, filter: "blur(6px)" }}
                    animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
                    transition={{ duration: 0.5, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                    className="flex-1 rounded-[22px] sm:rounded-[24px] bg-[#e2e2df] dark:bg-[#dcdcd8] text-zinc-900 p-2.5 sm:p-3 flex flex-col items-center justify-center text-center shadow-xs"
                  >
                    <span
                      style={{ color: activeItem.cardAccentBg }}
                      className="text-2xl sm:text-4xl font-semibold tracking-tight leading-none"
                    >
                      {activeItem.aiMatchPercent}%
                    </span>
                    <span className="text-[9.5px] sm:text-[10px] font-bold uppercase tracking-wider text-zinc-700 mt-1">
                      AI MATCH • {activeItem.ratingScore}
                    </span>
                  </motion.div>

                  {/* Bottom Tile: Framed Classification Code */}
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 14, filter: "blur(6px)" }}
                    animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
                    transition={{ duration: 0.5, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    className="flex-1 rounded-[22px] sm:rounded-[24px] bg-zinc-500/80 dark:bg-zinc-600/75 text-white p-2.5 sm:p-3 flex items-center justify-center"
                  >
                    <div className="border border-white/75 px-3 py-1 text-lg sm:text-2xl font-medium tracking-wider">
                      {activeItem.classificationCode}
                    </div>
                  </motion.div>
                </div>
              </div>

              {/* BOTTOM MAIN STORY CARD (Synopsis / Album Info + Starring/Tracks + Creator) */}
              <motion.div
                initial={{ opacity: 0, y: 20, filter: "blur(8px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                transition={{ duration: 0.6, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                style={{ backgroundColor: activeItem.cardAccentBg }}
                className="flex-1 rounded-[28px] p-6 sm:p-7 text-white flex flex-col justify-between shadow-md"
              >
                <div>
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-white/80">
                      {activeItem.eyebrow}
                    </span>
                    <span className="text-[11px] font-medium text-white/85 bg-black/20 px-2.5 py-0.5 rounded-full">
                      {activeItem.ratingScore} {activeItem.ratingLabel}
                    </span>
                  </motion.div>

                  <motion.h1
                    initial={{ opacity: 0, y: 12, filter: "blur(8px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    transition={{ duration: 0.6, delay: 0.24, ease: [0.22, 1, 0.36, 1] }}
                    className="text-2xl sm:text-3xl md:text-4xl font-semibold tracking-tight mt-2 leading-tight"
                  >
                    {activeItem.title}
                  </motion.h1>

                  <motion.p
                    initial={{ opacity: 0, y: 10, filter: "blur(6px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    transition={{ duration: 0.6, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    className="mt-3 text-xs sm:text-sm text-white/90 leading-relaxed"
                  >
                    {activeItem.synopsis}
                  </motion.p>
                </div>

                {/* Middle Split: Left List (Starring / Themes / Tracks) + Right Twin Outlined Boxes */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 sm:gap-3 items-stretch sm:items-end my-5">
                  <div className="sm:col-span-5">
                    <motion.div
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.4, delay: 0.32 }}
                      className="text-[10px] font-semibold uppercase tracking-wider text-white/75 mb-2"
                    >
                      {activeItem.listHeading}
                    </motion.div>
                    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 sm:block sm:space-y-1 text-xs sm:text-[13px]">
                      {activeItem.listItems.map((entry, idx) => (
                        <motion.li
                          key={entry}
                          initial={{ opacity: 0, x: -8, filter: "blur(4px)" }}
                          animate={{ opacity: 1, x: 0, filter: "blur(0px)" }}
                          transition={{
                            duration: 0.45,
                            delay: 0.34 + idx * 0.045,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                        >
                          <span className="underline decoration-white/55 underline-offset-3 hover:decoration-white cursor-pointer">
                            {entry}
                          </span>
                        </motion.li>
                      ))}
                    </ul>
                  </div>

                  {/* Twin Rounded Boxes (Stat Box + Creator Box) */}
                  <motion.div
                    initial={{ opacity: 0, y: 12, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.5, delay: 0.38, ease: [0.22, 1, 0.36, 1] }}
                    className="sm:col-span-7 flex items-stretch gap-2.5"
                  >
                    <div className="w-22 shrink-0 rounded-[22px] border border-white/45 p-3 flex flex-col items-center justify-center text-center">
                      <span className="text-3xl sm:text-4xl font-semibold leading-none">
                        {activeItem.statNumber}
                      </span>
                      <span className="text-[9.5px] font-medium uppercase tracking-wider text-white/80 mt-1.5">
                        {activeItem.statLabel}
                      </span>
                    </div>

                    <div className="flex-1 rounded-[22px] border border-white/45 p-3 flex items-center gap-3 min-w-0">
                      <img
                        src={activeItem.creatorAvatar}
                        alt={activeItem.creatorName}
                        className="size-11 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-[9px] font-medium uppercase tracking-wider text-white/75">
                          {activeItem.creatorRole}
                        </div>
                        <div className="text-xs sm:text-[13px] font-semibold leading-snug">
                          {activeItem.creatorName}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                </div>

                {/* Bottom Action Row: Add to Watchlist/Reading List/Playlist + Share */}
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: 0.44, ease: [0.22, 1, 0.36, 1] }}
                  className="flex items-center justify-between gap-3 pt-1"
                >
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleSavedList(activeItem)}
                      className={`h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        isInList
                          ? "bg-white text-zinc-900"
                          : "border border-white/75 text-white hover:bg-white/15"
                      }`}
                    >
                      {isInList ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}
                      <span>{isInList ? activeItem.addedButtonLabel : activeItem.addButtonLabel}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => showToast(`Copied share link for "${activeItem.title}"`)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-white/90 hover:text-white cursor-pointer"
                  >
                    <span>Sharing</span>
                    <Share2 className="size-3.5" />
                  </button>
                </motion.div>
              </motion.div>
            </div>

            {/* ------------------------------------------------------------- */}
            {/* RIGHT COLUMN: BIG FULL-BLEED MEDIA VISUAL CARD                */}
            {/* ------------------------------------------------------------- */}
            <motion.div
              initial={{ opacity: 0, scale: 0.97, filter: "blur(8px)" }}
              animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
              transition={{ duration: 0.65, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6 xl:col-span-7 relative rounded-[28px] overflow-hidden min-h-[460px] md:min-h-[680px] lg:min-h-full bg-zinc-900 group shadow-md order-1 lg:order-2"
            >
              <img
                src={activeItem.heroImage}
                alt={activeItem.title}
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-700"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/25" />

              {/* Top-Left Format Pill */}
              <div className="absolute top-5 left-5 flex items-center gap-2">
                <span className="px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-black/55 text-white backdrop-blur-md border border-white/15">
                  {activeItem.mediaType}
                </span>
              </div>

              {/* Top-Right Floating Glass Action Stack (Comment, Heart, Bookmark) */}
              <div className="absolute top-5 right-5 flex flex-col items-end gap-2.5 z-20">
                <button
                  type="button"
                  onClick={() => setCommentOpen((o) => !o)}
                  className="inline-flex items-center gap-3 pl-4 pr-1.5 py-1.5 rounded-full hover:bg-zinc-900/75 text-white text-xs font-medium backdrop-blur-xl border border-white/15 transition-colors cursor-pointer"
                >
                  <span>Comment ({itemComments.length})</span>
                  <span className="size-7 rounded-full bg-white/85 text-zinc-900 flex items-center justify-center">
                    <MessageSquare className="size-3.5 fill-zinc-900" />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleLike(activeItem.id, activeItem.title)}
                  aria-label="Favorite"
                  className={`size-9 rounded-full flex items-center justify-center backdrop-blur-xl transition-transform active:scale-90 cursor-pointer ${
                    isLiked
                      ? "bg-rose-500 text-white shadow-md"
                      : "bg-white/75 hover:bg-white text-zinc-900"
                  }`}
                >
                  <Heart className={`size-4 ${isLiked ? "fill-white" : "fill-zinc-900"}`} />
                </button>

                <button
                  type="button"
                  onClick={() => toggleBookmark(activeItem)}
                  aria-label="Bookmark to Vault"
                  className={`size-9 rounded-full flex items-center justify-center backdrop-blur-xl transition-transform active:scale-90 cursor-pointer ${
                    isBookmarked
                      ? "bg-amber-400 text-zinc-950 shadow-md"
                      : "bg-white/75 hover:bg-white text-zinc-900"
                  }`}
                >
                  <Bookmark className={`size-4 ${isBookmarked ? "fill-zinc-950" : "fill-zinc-900"}`} />
                </button>
              </div>

              {/* Expandable Curator Comment Drawer */}
              {commentOpen && (
                <div className="absolute top-20 right-5 w-72 sm:w-80 rounded-2xl bg-zinc-950/25 backdrop-blur-xl border border-white/15 p-4 text-white z-30 shadow-2xl">
                  <div className="text-xs font-semibold uppercase tracking-wider text-white/60 mb-2">
                    Curator Notes
                  </div>
                  <div className="space-y-2 max-h-32 overflow-y-auto mb-3 pr-1">
                    {itemComments.map((c, i) => (
                      <div key={i} className="text-xs bg-white/10 rounded-xl p-2.5 leading-relaxed">
                        “{c}”
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleAddComment} className="flex gap-1.5">
                    <input
                      type="text"
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="Add a note for friends..."
                      className="flex-1 bg-white/10 border border-white/15 rounded-full px-3 py-1.5 text-xs text-white placeholder:text-white/45 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-full bg-white text-zinc-950 text-xs font-semibold cursor-pointer"
                    >
                      Post
                    </button>
                  </form>
                </div>
              )}

              {/* Bottom-Left Play Trailer / Preview / Reading Score Control */}
              <div className="absolute bottom-5 left-5 flex items-center gap-3.5 z-10">
                <button
                  type="button"
                  onClick={() => {
                    const next = isPlaying ? null : activeItem.id
                    setPlayingId(next)
                    if (next) showToast(`▶ Playing: ${activeItem.playLabel} for ${activeItem.title}`)
                  }}
                  aria-label={activeItem.playLabel}
                  className="size-13 rounded-full border border-white/70 bg-black/35 hover:bg-black/60 backdrop-blur-md text-white flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
                >
                  {isPlaying ? (
                    <Pause className="size-5 fill-white" />
                  ) : (
                    <Play className="size-5 fill-white ml-0.5" />
                  )}
                </button>
                <div className="text-white">
                  <div className="text-sm sm:text-base font-medium leading-tight">
                    {isPlaying ? "Now Playing..." : activeItem.playLabel}
                  </div>
                  <div className="text-xs text-white/75 mt-0.5">{activeItem.playDuration}</div>
                </div>
              </div>

              {/* Bottom-Right Quick-Add (+) Circle Button */}
              <button
                type="button"
                onClick={() => toggleSavedList(activeItem)}
                title={isInList ? activeItem.addedButtonLabel : activeItem.addButtonLabel}
                aria-label={activeItem.addButtonLabel}
                style={{ backgroundColor: isInList ? "#189e52" : activeItem.cardAccentBg }}
                className="absolute bottom-5 right-5 size-11 rounded-full text-white flex items-center justify-center shadow-lg hover:scale-105 transition-transform cursor-pointer z-10"
              >
                {isInList ? <Check className="size-5" /> : <Plus className="size-5" />}
              </button>
            </motion.div>
          </motion.div>
        </AnimatePresence>
        )}
          </>
        )}

        <QuickCaptureModal open={captureOpen} onClose={() => setCaptureOpen(false)} />
        </div>
      </div>
    </NotchNav>
  )
}
