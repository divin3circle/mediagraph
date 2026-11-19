"use client"

import React, { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import {
  ArrowLeft,
  Compass,
  Headphones,
  Layers,
  ListMusic,
  Moon,
  Pause,
  Play,
  Sparkles,
  Sun,
  Trash2,
  Users,
} from "lucide-react"
import { NotchNav, type NotchItemData } from "@/components/ui/adaptive-notch-navigation-bar"
import RequireAuth from "@/components/auth/RequireAuth"
import GradualBlur from "@/components/ui/GradualBlur"
import SwipeRow from "@/components/ui/SwipeRow"
import type { VaultPlaylist } from "@/components/dashboard/VaultView"

const IMG_BASE = "https://kedhar-components.pages.dev/easel-showcase-template/"
const FALLBACK_PLAYLISTS: VaultPlaylist[] = [
  {
    id: "pl-dune-ambient",
    name: "Reading Dune — Desert Ambient",
    description: "Weightless pedal steel, modular synth drones, and slow-burn atmospheric scores for Arrakis.",
    vibeTag: "desert-mysticism",
    tracks: [
      { id: "tr-1", title: "An Ending (Ascent)", artist: "Brian Eno", duration: "4:24", coverUrl: IMG_BASE + "a6.webp" },
      { id: "tr-2", title: "Time", artist: "Hans Zimmer", duration: "4:35", coverUrl: IMG_BASE + "a1.webp" },
      { id: "tr-3", title: "Substrata", artist: "Biosphere", duration: "5:12", coverUrl: IMG_BASE + "b5.webp" },
      { id: "tr-4", title: "andata", artist: "Ryuichi Sakamoto", duration: "4:16", coverUrl: IMG_BASE + "b1.webp" },
    ],
  },
  {
    id: "pl-rainy-tokyo",
    name: "Rainy Tokyo Late Night",
    description: "Nocturnal piano trios and intimate art-rock paired with Haruki Murakami & Celine Song.",
    vibeTag: "quiet-longing",
    tracks: [
      { id: "tr-5", title: "Weird Fishes / Arpeggi", artist: "Radiohead", duration: "5:18", coverUrl: IMG_BASE + "b6.webp" },
      { id: "tr-6", title: "Waltz for Debby", artist: "Bill Evans Trio", duration: "6:54", coverUrl: IMG_BASE + "a3.webp" },
      { id: "tr-7", title: "On the Nature of Daylight", artist: "Max Richter", duration: "6:11", coverUrl: IMG_BASE + "a4.webp" },
    ],
  },
  {
    id: "pl-neon-noir",
    name: "Neon Noir & Late Coding",
    description: "Rain-soaked analog synth brass and nocturnal UK garage for Cyberpunk & Blade Runner vibes.",
    vibeTag: "neon-noir",
    tracks: [
      { id: "tr-8", title: "Blade Runner Blues", artist: "Vangelis", duration: "8:53", coverUrl: IMG_BASE + "b4.webp" },
      { id: "tr-9", title: "Archangel", artist: "Burial", duration: "3:58", coverUrl: IMG_BASE + "a2.webp" },
      { id: "tr-10", title: "Xtal", artist: "Aphex Twin", duration: "4:54", coverUrl: IMG_BASE + "c4.webp" },
    ],
  },
]

const NAV_ITEMS: NotchItemData[] = [
  { id: "foryou", label: "For You", icon: Sparkles },
  { id: "vault", label: "My Vault", icon: Layers },
  { id: "soundtracks", label: "Soundtracks", icon: Headphones },
  { id: "circles", label: "Social Circles", icon: Users },
  { id: "bridges", label: "Vibe Bridges", icon: Compass },
]

export default function PlaylistDetailPage() {
  const params = useParams<{ id: string }>()
  const [dark, setDark] = useState(true)
  const [playlist, setPlaylist] = useState<VaultPlaylist>(FALLBACK_PLAYLISTS[0])
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window === "undefined") return
    const savedTheme = window.localStorage.getItem("mediagraph_theme")
    const isDark = savedTheme ? savedTheme === "dark" : true
    setDark(isDark)
    document.documentElement.classList.toggle("dark", isDark)

    const savedPl = window.localStorage.getItem("mediagraph_playlists_v1")
    const list: VaultPlaylist[] = savedPl ? JSON.parse(savedPl) : FALLBACK_PLAYLISTS
    const found = list.find((p) => p.id === params.id) || FALLBACK_PLAYLISTS[0]
    setPlaylist(found)
  }, [params.id])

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
    const nextTracks = playlist.tracks.filter((t) => t.id !== trackId)
    const updated = { ...playlist, tracks: nextTracks }
    setPlaylist(updated)
    if (typeof window !== "undefined") {
      const savedPl = window.localStorage.getItem("mediagraph_playlists_v1")
      const list: VaultPlaylist[] = savedPl ? JSON.parse(savedPl) : FALLBACK_PLAYLISTS
      window.localStorage.setItem(
        "mediagraph_playlists_v1",
        JSON.stringify(list.map((p) => (p.id === updated.id ? updated : p))),
      )
    }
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
            onClick={() => notify(`Exported "${playlist.name}" to Spotify & Apple Music`)}
            className="h-9 px-4 rounded-full bg-foreground text-background text-xs font-semibold cursor-pointer hover:opacity-90"
          >
            Export Playlist
          </button>
        </div>

        {/* Hero Banner with GradualBlur */}
        <div className="relative h-72 sm:h-96 md:h-[480px] shrink-0 rounded-[28px] overflow-hidden bg-zinc-900 shadow-md">
          <img
            src={playlist.tracks[0]?.coverUrl || IMG_BASE + "a6.webp"}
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
            const isPlaying = playingTrackId === tr.id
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
                        const next = isPlaying ? null : tr.id
                        setPlayingTrackId(next)
                        if (next) notify(`▶ Playing "${tr.title}"`)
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
