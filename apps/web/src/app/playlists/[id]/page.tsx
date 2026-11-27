"use client"

import React, { useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import {
  ArrowLeft,
  Compass,
  Headphones,
  Layers,
  ListMusic,
  Moon,
  Pause,
  Play,
  Share2,
  Sparkles,
  Sun,
  Trash2,
  Users,
} from "lucide-react"
import { NotchNav, type NotchItemData } from "@/components/ui/adaptive-notch-navigation-bar"
import EmptyState from "@/components/ui/EmptyState"
import RequireAuth from "@/components/auth/RequireAuth"
import GradualBlur from "@/components/ui/GradualBlur"
import SwipeRow from "@/components/ui/SwipeRow"
import { useAuth } from "@/hooks/useAuth"
import { useAudioPlayer } from "@/components/player/AudioPlayerProvider"
import {
  subscribePlaylists,
  upsertPlaylist,
  type PlaylistTrack,
  type VaultPlaylist,
} from "@/lib/vaultStore"

const NAV_ITEMS: NotchItemData[] = [
  { id: "foryou", label: "For You", icon: Sparkles },
  { id: "vault", label: "My Vault", icon: Layers },
  { id: "soundtracks", label: "Soundtracks", icon: Headphones },
  { id: "circles", label: "Social Circles", icon: Users },
  { id: "bridges", label: "Vibe Bridges", icon: Compass },
]

export default function PlaylistDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const { user } = useAuth()
  const [dark, setDark] = useState(true)
  const [playlist, setPlaylist] = useState<VaultPlaylist | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const { toggleTrack, isActive } = useAudioPlayer()

  useEffect(() => {
    if (typeof window === "undefined") return
    const savedTheme = window.localStorage.getItem("mediagraph_theme")
    const isDark = savedTheme ? savedTheme === "dark" : true
    setDark(isDark)
    document.documentElement.classList.toggle("dark", isDark)
  }, [])

  useEffect(() => {
    const unsub = subscribePlaylists(user?.uid, (list) => {
      const found = list.find((p) => p.id === params.id) ?? null
      setPlaylist(found)
    })
    return () => {
      unsub()
    }
  }, [user?.uid, params.id])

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

  const notify = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast((p) => (p === msg ? null : p)), 2400)
  }

  const handleRemoveTrack = (trackId: string) => {
    if (!playlist) return
    const nextTracks = playlist.tracks.filter((t) => t.id !== trackId)
    const updated = { ...playlist, tracks: nextTracks }
    setPlaylist(updated)
    void upsertPlaylist(user?.uid, updated)
    notify("Removed track from playlist")
  }

  const LogoSlot = (
    <Link href="/dashboard" className="flex items-center gap-2 h-8.5">
      {/*<div className="flex size-7 items-center justify-center rounded-lg bg-white overflow-hidden shadow-xs">
        <img src="/logo.png" alt="Media Graph" className="size-6 object-contain" />
      </div>*/}
      <span className="hidden sm:inline text-xs sm:text-sm font-bold tracking-tight">
        Media Graph
      </span>
    </Link>
  )

  const RightSlot = (
    <div className="flex items-center gap-2 h-8.5">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Toggle theme"
        className="flex size-7 cursor-pointer items-center justify-center rounded-full bg-zinc-800 text-zinc-200 hover:bg-zinc-700 dark:bg-zinc-300 dark:text-zinc-900 transition-colors"
      >
        {dark ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
      </button>
    </div>
  )

  const handleCopyTracklist = async () => {
    if (!playlist) return
    const lines = [
      `${playlist.name} - Media Graph playlist`,
      ...playlist.tracks.map((t, i) => `${i + 1}. ${t.title} - ${t.artist}`),
    ]
    try {
      await navigator.clipboard.writeText(lines.join("\n"))
      notify(`Copied "${playlist.name}" tracklist to clipboard`)
    } catch {
      notify("Clipboard unavailable in this browser")
    }
  }

  if (!playlist) {
    return (
      <RequireAuth requireOnboarding>
        <div className="min-h-dvh w-full bg-background flex items-center justify-center p-4">
          <EmptyState
            icon={<ListMusic className="size-5" />}
            title="Playlist not found"
            description="It may have been cleared from this device."
            actionLabel="Back to Dashboard"
            onAction={() => router.push("/dashboard")}
          />
        </div>
      </RequireAuth>
    )
  }

  return (
    <RequireAuth requireOnboarding>
    <NotchNav
      mode="overlay"
      items={NAV_ITEMS}
      activeId="vault"
      position="top"
      logo={LogoSlot}
      rightContent={RightSlot}
    >
      <div className="min-h-dvh w-full bg-background text-foreground pt-24 pb-14 px-3 sm:px-4 md:px-6">
      <div className="w-full max-w-4xl mx-auto py-3 flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="size-4" />
            <span>Back to Vault</span>
          </Link>

          <button
            type="button"
            onClick={() => void handleCopyTracklist()}
            className="h-9 px-4 rounded-full bg-foreground text-background text-xs font-semibold cursor-pointer hover:opacity-90 inline-flex items-center gap-1.5"
          >
            <Share2 className="size-3.5" />
            Copy Tracklist
          </button>
        </div>

        {/* Hero Banner with GradualBlur */}
        <div className="relative h-72 sm:h-96 md:h-[480px] shrink-0 rounded-[28px] overflow-hidden bg-zinc-900 shadow-md">
          <img
            src={playlist.tracks[0]?.coverUrl || ""}
            alt={playlist.name}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <GradualBlur
            position="bottom"
            height="10rem"
            strength={2.4}
            layers={8}
            curve="bezier"
            tint="rgba(10, 10, 14, 0.78)"
            zIndex={2}
          />
          <div className="relative z-10 h-full flex flex-col justify-end p-6 text-white">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-white/75">
              <ListMusic className="size-3.5" />
              <span>#{playlist.vibeTag} • {playlist.tracks.length} Tracks</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-semibold mt-1">{playlist.name}</h1>
            <p className="text-xs sm:text-sm text-white/80 mt-1 max-w-2xl">
              {playlist.description}
            </p>
          </div>
        </div>

        {/* Swipable Tracklist */}
        <div className="flex flex-col">
          {playlist.tracks.map((tr, idx) => {
            const isPlaying = isActive(tr.id)
            return (
              <SwipeRow
                key={tr.id}
                height={66}
                radius={16}
                rowColor={dark ? "#19191b" : "#ffffff"}
                textColor={dark ? "#f1f1ef" : "#141414"}
                drawerColor={dark ? "#27272a" : "#e4e4e7"}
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
                    <span className="w-4 text-center text-xs opacity-60 font-medium">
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
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs opacity-65">{tr.duration}</span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        handleTogglePlayTrack(tr)
                      }}
                      className="size-8 rounded-full bg-foreground text-background flex items-center justify-center cursor-pointer"
                    >
                      {isPlaying ? <Pause className="size-3.5" /> : <Play className="size-3.5 ml-0.5" />}
                    </button>
                  </div>
                </div>
              </SwipeRow>
            )
          })}
        </div>

        {toast && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 text-xs font-semibold shadow-xl">
            {toast}
          </div>
        )}
      </div>
      </div>
    </NotchNav>
    </RequireAuth>
  )
}
