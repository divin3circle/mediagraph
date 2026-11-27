"use client"

import React, { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  Cloud,
  Copy,
  Cpu,
  Download,
  Film,
  Headphones,
  Layers,
  Pin,
  PinOff,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react"
import {
  detectChromeGeminiNano,
  type HybridRoutingMode,
  type LibraryItem,
  type MediaType,
} from "@media-graph/shared"
import { useAuth } from "@/hooks/useAuth"
import { useThemeMode } from "@/hooks/useThemeMode"
import { useAppConfig } from "@/hooks/useAppConfig"
import { useToast } from "@/components/ui/ToastProvider"
import { subscribeLibrary, subscribePlaylists, type VaultPlaylist } from "@/lib/vaultStore"
import { subscribeUserCircles } from "@/lib/circlesStore"
import { deriveMemberTaste, type MemberTaste } from "@/lib/circlesStore"
import { updateUserProfile } from "@/lib/userProfile"
import { uploadProfileImage, type ProfileImageKind } from "@/lib/profileImages"
import { getQuotaState, type QuotaState } from "@/lib/dailyQuota"
import { clearMediaGraphStorage, STORAGE_KEYS, writeStorageJson } from "@/lib/storage"
import Ribbon from "@/components/ui/ribbon"
import EmptyState from "@/components/ui/EmptyState"
import WaitlistScreen from "@/components/auth/WaitlistScreen"
import { ROOM_META, type SocialCircle } from "@/mock/circlesData"
import { downloadProfileCard } from "./exportProfileCard"

type ProfileTab = "pinned" | "vault" | "playlists" | "circles" | "settings"

const FORMAT_OPTIONS: Array<{ id: MediaType; label: string }> = [
  { id: "movie", label: "Movies" },
  { id: "book", label: "Books" },
  { id: "music", label: "Music" },
]

const ENGINE_OPTIONS: Array<{
  id: HybridRoutingMode
  label: string
  sub: string
  hint: string
  icon: typeof Cpu
}> = [
  {
    id: "prefer_on_device",
    label: "Gemini Nano",
    sub: "On-Device",
    hint: "Runs locally in Chrome: private, offline-capable, no rate limits. Falls back to cloud if Nano is not on the device.",
    icon: Cpu,
  },
  {
    id: "prefer_cloud",
    label: "Gemini Cloud",
    sub: "2.5 Flash",
    hint: "Full-strength cloud reasoning in any browser. Requires an internet connection.",
    icon: Cloud,
  },
]

function bannerGradient(seed: string): string {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 997
  }
  const hueA = (hash * 47) % 360
  const hueB = (hueA + 80) % 360
  return `linear-gradient(120deg, hsl(${hueA} 65% 32%), hsl(${hueB} 60% 22%) 60%, #0b0b10)`
}

function typeIcon(mediaType: MediaType) {
  if (mediaType === "movie") return Film
  if (mediaType === "book") return BookOpen
  return Headphones
}

export default function ProfilePage() {
  const router = useRouter()
  const { user, profile, loading: authLoading, access, isAdmin, refreshProfile } = useAuth()
  const { isDark } = useThemeMode()
  const { config, updateConfig, resetWorkspace } = useAppConfig()
  const { showToast } = useToast()

  const [library, setLibrary] = useState<LibraryItem[]>([])
  const [playlists, setPlaylists] = useState<VaultPlaylist[]>([])
  const [circles, setCircles] = useState<SocialCircle[]>([])
  const [taste, setTaste] = useState<MemberTaste | null>(null)
  const [tab, setTab] = useState<ProfileTab>("pinned")
  const [nanoState, setNanoState] = useState<"checking" | "ready" | "unavailable">("checking")
  const [nameDraft, setNameDraft] = useState("")
  const [bioDraft, setBioDraft] = useState("")
  const [savedFlash, setSavedFlash] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [uploading, setUploading] = useState<ProfileImageKind | null>(null)
  const [quota, setQuota] = useState<QuotaState | null>(null)
  const bannerInputRef = useRef<HTMLInputElement>(null)
  const avatarInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!user?.uid) return
    const unsubs = [
      subscribeLibrary(user.uid, setLibrary),
      subscribePlaylists(user.uid, setPlaylists),
      subscribeUserCircles(user.uid, setCircles),
    ]
    void deriveMemberTaste(user.uid, { allowLocal: true }).then(setTaste)
    return () => unsubs.forEach((u) => u())
  }, [user?.uid])

  useEffect(() => {
    setNameDraft(profile?.displayName ?? "")
    setBioDraft(profile?.bio ?? "")
  }, [profile?.displayName, profile?.bio])

  useEffect(() => {
    let cancelled = false
    setNanoState("checking")
    void detectChromeGeminiNano().then((result) => {
      if (!cancelled) setNanoState(result.available ? "ready" : "unavailable")
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    void getQuotaState(user?.uid).then((state) => {
      if (!cancelled) setQuota(state)
    })
    return () => {
      cancelled = true
    }
  }, [user?.uid])

  const pinnedIds = useMemo(() => profile?.pinnedItemIds ?? [], [profile?.pinnedItemIds])
  const pinnedItems = useMemo(
    () =>
      pinnedIds
        .map((id) => library.find((item) => item.id === id))
        .filter((item): item is LibraryItem => Boolean(item)),
    [pinnedIds, library],
  )

  const stats = useMemo(
    () => [
      { label: "Saved", value: library.length },
      { label: "Playlists", value: playlists.length },
      { label: "Circles", value: circles.length },
      { label: "Pinned", value: pinnedItems.length },
    ],
    [library.length, playlists.length, circles.length, pinnedItems.length],
  )

  const tabs: Array<{ id: ProfileTab; label: string; count: number }> = [
    { id: "pinned", label: "Pinned", count: pinnedItems.length },
    { id: "vault", label: "Vault", count: library.length },
    { id: "playlists", label: "Playlists", count: playlists.length },
    { id: "circles", label: "Circles", count: circles.length },
    { id: "settings", label: "Settings", count: 0 },
  ]

  const uid = user?.uid ?? ""
  const displayName = profile?.displayName || user?.displayName || "Curator"
  const plan = profile?.plan ?? "explorer"
  const planLabel = plan === "pro" ? "Media Graph Pro" : plan === "group" ? "Circle Group" : "Explorer Plan"

  const copyUid = async () => {
    try {
      await navigator.clipboard.writeText(uid)
      showToast({ title: "Profile ID copied to clipboard" })
    } catch {
      showToast({ title: "Clipboard unavailable", variant: "destructive" })
    }
  }

  const handleTogglePin = async (item: LibraryItem) => {
    if (!uid) return
    const next = pinnedIds.includes(item.id)
      ? pinnedIds.filter((id) => id !== item.id)
      : [...pinnedIds, item.id]
    await updateUserProfile(uid, { pinnedItemIds: next })
    await refreshProfile()
    showToast({
      title: pinnedIds.includes(item.id) ? `Unpinned "${item.title}"` : `Pinned "${item.title}" to your profile`,
    })
  }

  const handleSaveIdentity = async () => {
    if (!uid || !nameDraft.trim()) return
    await updateUserProfile(uid, { displayName: nameDraft.trim(), bio: bioDraft.trim() })
    await refreshProfile()
    setSavedFlash(true)
    setTimeout(() => setSavedFlash(false), 1800)
    showToast({ title: "Profile updated" })
  }

  const handleExportCard = () => {
    setExporting(true)
    try {
      downloadProfileCard({
        displayName,
        plan,
        bio: profile?.bio ?? "",
        vibes: taste?.topVibes ?? [],
        stats,
        accent: "#10b981",
      })
      showToast({ title: "Profile card downloaded", description: "Share it anywhere." })
    } finally {
      setExporting(false)
    }
  }

  const handleUploadImage = async (kind: ProfileImageKind, file: File | undefined) => {
    if (!uid || !file) return
    setUploading(kind)
    try {
      const url = await uploadProfileImage(uid, kind, file)
      await updateUserProfile(uid, kind === "banner" ? { bannerURL: url } : { photoURL: url })
      await refreshProfile()
      showToast({
        title: kind === "banner" ? "Banner updated" : "Profile picture updated",
      })
    } catch (err) {
      const reason = err instanceof Error ? err.message : "Upload failed. Try again."
      showToast({ title: reason, variant: "destructive" })
    } finally {
      setUploading(null)
    }
  }

  const handleClearVault = () => {
    clearMediaGraphStorage()
    writeStorageJson(STORAGE_KEYS.LIBRARY, [])
    writeStorageJson(STORAGE_KEYS.PLAYLISTS, [])
    writeStorageJson(STORAGE_KEYS.CIRCLES, [])
    resetWorkspace()
    showToast({ title: "Cleared local Vault, Playlists & Circles" })
  }

  if (authLoading || access === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Ribbon size={28} />
      </div>
    )
  }

  if (access === "pending") {
    return <WaitlistScreen />
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <EmptyState
          icon={<Sparkles className="size-5" />}
          title="Sign in to view your profile"
          description="Your taste graph, pinned media, and circles live behind your account."
          actionLabel="Sign In"
          onAction={() => router.push("/signin")}
        />
      </div>
    )
  }

  return (
    <div className={`min-h-screen w-full ${isDark ? "bg-background" : "bg-background"}`}>
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-6">
        {/* TOP BAR */}
        <div className="flex items-center justify-between gap-2 mb-6">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-border bg-card text-xs font-semibold text-foreground hover:bg-secondary transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            <span>Dashboard</span>
          </Link>
          {isAdmin && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-border bg-card text-xs font-semibold text-[#10b981] hover:bg-secondary transition-colors"
            >
              <ShieldCheck className="size-3.5" />
              <span>Admin</span>
            </Link>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: IDENTITY CARD */}
          <div className="lg:col-span-4 rounded-[28px] border border-border bg-card overflow-hidden shadow-md">
            <div
              className="relative h-60 sm:h-72"
              style={
                profile?.bannerURL ? undefined : { background: bannerGradient(uid || displayName) }
              }
            >
              {profile?.bannerURL && (
                <img
                  src={profile.bannerURL}
                  alt={`${displayName} banner`}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-black/25" />
              <button
                type="button"
                onClick={() => bannerInputRef.current?.click()}
                disabled={uploading !== null}
                className="absolute bottom-3 right-3 h-8 px-3 rounded-full bg-black/55 text-white text-[10.5px] font-semibold backdrop-blur-md inline-flex items-center gap-1.5 cursor-pointer hover:bg-black/75 transition-colors disabled:opacity-50"
              >
                {uploading === "banner" ? <Ribbon size={12} /> : <Camera className="size-3.5" />}
                <span>{profile?.bannerURL ? "Change Banner" : "Add Banner"}</span>
              </button>
            </div>
            <div className="px-5 pb-5 -mt-10 relative">
              <div className="relative w-fit">
                <div className="size-20 rounded-full border-4 border-card overflow-hidden bg-[#10b981] text-white flex items-center justify-center text-2xl font-bold shadow-lg">
                  {profile?.photoURL || user.photoURL ? (
                    <img
                      src={profile?.photoURL || user.photoURL || ""}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    displayName.slice(0, 2).toUpperCase()
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={uploading !== null}
                  aria-label="Change profile picture"
                  className="absolute -bottom-0.5 -right-0.5 size-6.5 rounded-full bg-foreground text-background flex items-center justify-center shadow-md cursor-pointer hover:opacity-85 transition-opacity disabled:opacity-50"
                >
                  {uploading === "avatar" ? <Ribbon size={11} /> : <Camera className="size-3" />}
                </button>
              </div>

              <div className="mt-3 flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-semibold text-foreground tracking-tight">{displayName}</h1>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#10b981]/10 border border-[#10b981]/40 text-[#10b981] text-[10.5px] font-bold uppercase tracking-wider">
                  <Sparkles className="size-3" />
                  {planLabel}
                </span>
              </div>

              <button
                type="button"
                onClick={() => void copyUid()}
                className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-mono text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                title="Copy profile ID"
              >
                <span>{uid.slice(0, 14)}...</span>
                <Copy className="size-3" />
              </button>

              {(profile?.bio || taste?.topVibes.length) && (
                <p className="mt-2.5 text-xs text-muted-foreground leading-relaxed">
                  {profile?.bio ||
                    `Mapping taste across ${library.length} saved works.`}
                </p>
              )}

              {taste && taste.topVibes.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {taste.topVibes.map((v) => (
                    <span
                      key={v}
                      className="px-2 py-0.5 rounded-full bg-secondary text-[10.5px] font-medium text-muted-foreground"
                    >
                      #{v}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-4 grid grid-cols-4 gap-2">
                {stats.map((s) => (
                  <div key={s.label} className="rounded-2xl border border-border bg-background px-2 py-2.5 text-center">
                    <div className="text-lg font-bold text-foreground leading-none">{s.value}</div>
                    <div className="text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground mt-1">
                      {s.label}
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleExportCard}
                disabled={exporting}
                className="mt-4 w-full h-10 rounded-full bg-foreground text-background text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
              >
                {exporting ? <Ribbon size={14} /> : <Download className="size-3.5" />}
                <span>Export Profile Card</span>
              </button>

              <input
                ref={bannerInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  void handleUploadImage("banner", e.target.files?.[0])
                  e.target.value = ""
                }}
              />
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  void handleUploadImage("avatar", e.target.files?.[0])
                  e.target.value = ""
                }}
              />
            </div>
          </div>

          {/* RIGHT: TABBED CONTENT */}
          <div className="lg:col-span-8 flex flex-col gap-4 min-w-0">
            <div className="flex items-center gap-1.5 rounded-full bg-card border border-border p-1 overflow-x-auto touch-pan-x max-w-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    tab === t.id
                      ? "bg-foreground text-background shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {t.label}
                  {t.id !== "settings" && t.count > 0 && (
                    <span className={`ml-1.5 ${tab === t.id ? "opacity-70" : "text-muted-foreground"}`}>
                      ({t.count})
                    </span>
                  )}
                </button>
              ))}
            </div>

            {tab === "pinned" &&
              (pinnedItems.length === 0 ? (
                <EmptyState
                  icon={<Pin className="size-5" />}
                  title="No pinned media yet"
                  description="Open any item in your Vault and hit the pin button - your top picks show here on your profile."
                  actionLabel="Browse Vault"
                  onAction={() => router.push("/dashboard")}
                />
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                  {pinnedItems.map((item) => {
                    const Icon = typeIcon(item.mediaType)
                    return (
                      <div
                        key={item.id}
                        className="group relative rounded-[22px] border border-border bg-card overflow-hidden"
                      >
                        <div className="relative aspect-square">
                          <img
                            src={item.coverUrl}
                            alt={item.title}
                            className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                          />
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/55 text-white text-[9.5px] font-bold uppercase tracking-wider backdrop-blur-md inline-flex items-center gap-1">
                            <Icon className="size-2.5" />
                            {item.mediaType}
                          </span>
                        </div>
                        <div className="p-3">
                          <div className="text-xs font-semibold text-foreground truncate">{item.title}</div>
                          <div className="text-[10.5px] text-muted-foreground truncate">{item.creator}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleTogglePin(item)}
                          aria-label={`Unpin ${item.title}`}
                          className="absolute top-2 right-2 size-7 rounded-full bg-black/55 text-white backdrop-blur-md flex items-center justify-center cursor-pointer hover:bg-black/75"
                        >
                          <PinOff className="size-3" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              ))}

            {tab === "vault" &&
              (library.length === 0 ? (
                <EmptyState
                  icon={<Layers className="size-5" />}
                  title="Your Vault is empty"
                  description="Capture links with Smart Capture or press Cmd+K to start your taste graph."
                  actionLabel="Open Dashboard"
                  onAction={() => router.push("/dashboard")}
                />
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                  {library.map((item) => {
                    const Icon = typeIcon(item.mediaType)
                    const isPinned = pinnedIds.includes(item.id)
                    return (
                      <div
                        key={item.id}
                        className="group relative rounded-[22px] border border-border bg-card overflow-hidden"
                      >
                        <div className="relative aspect-square">
                          <img
                            src={item.coverUrl}
                            alt={item.title}
                            className="absolute inset-0 w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                          />
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/55 text-white text-[9.5px] font-bold uppercase tracking-wider backdrop-blur-md inline-flex items-center gap-1">
                            <Icon className="size-2.5" />
                            {item.mediaType}
                          </span>
                        </div>
                        <div className="p-3">
                          <div className="text-xs font-semibold text-foreground truncate">{item.title}</div>
                          <div className="text-[10.5px] text-muted-foreground truncate">{item.creator}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleTogglePin(item)}
                          aria-label={isPinned ? `Unpin ${item.title}` : `Pin ${item.title}`}
                          className={`absolute top-2 right-2 size-7 rounded-full backdrop-blur-md flex items-center justify-center cursor-pointer ${
                            isPinned
                              ? "bg-[#10b981] text-white"
                              : "bg-black/55 text-white hover:bg-black/75"
                          }`}
                        >
                          <Pin className="size-3" />
                        </button>
                      </div>
                    )
                  })}
                </div>
              ))}

            {tab === "playlists" &&
              (playlists.length === 0 ? (
                <EmptyState
                  icon={<Headphones className="size-5" />}
                  title="No playlists yet"
                  description="Compose a soundtrack or run a circle consensus and save the result as a playlist."
                  actionLabel="Open Soundtracks"
                  onAction={() => router.push("/dashboard")}
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {playlists.map((pl) => (
                    <Link
                      key={pl.id}
                      href={`/playlists/${pl.id}`}
                      className="rounded-[22px] border border-border bg-card p-4 hover:bg-secondary/60 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-foreground truncate">{pl.name}</div>
                          <div className="text-[11px] text-muted-foreground truncate mt-0.5">
                            {pl.description || `${pl.tracks.length} tracks`}
                          </div>
                        </div>
                        <span className="shrink-0 px-2.5 py-1 rounded-full bg-secondary text-[10.5px] font-semibold text-muted-foreground">
                          {pl.tracks.length} tracks
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              ))}

            {tab === "circles" &&
              (circles.length === 0 ? (
                <EmptyState
                  icon={<Users className="size-5" />}
                  title="No circles yet"
                  description="Create a Watch Night or Book Club room and invite friends with a code."
                  actionLabel="Open Circles"
                  onAction={() => router.push("/dashboard")}
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {circles.map((circle) => {
                    const RoomIcon = ROOM_META[circle.roomType].icon
                    return (
                      <div key={circle.id} className="rounded-[22px] border border-border bg-card p-4">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-foreground truncate">{circle.name}</div>
                            <div className="text-[11px] text-muted-foreground mt-0.5 inline-flex items-center gap-1.5">
                              <RoomIcon className="size-3" />
                              {ROOM_META[circle.roomType].label} · {circle.members.length} members
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard
                                .writeText(circle.inviteCode)
                                .then(() => showToast({ title: "Invite code copied" }))
                                .catch(() => showToast({ title: "Clipboard unavailable", variant: "destructive" }))
                            }}
                            className="shrink-0 h-8 px-3 rounded-full border border-border bg-background hover:bg-secondary text-[11px] font-mono font-semibold text-foreground inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Copy className="size-3" />
                            {circle.inviteCode}
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              ))}

            {tab === "settings" && (
              <div className="flex flex-col gap-5 rounded-[28px] border border-border bg-card p-6">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="size-4 text-foreground" />
                  <h3 className="text-base font-semibold text-foreground">Account Settings</h3>
                </div>

                <div className="flex flex-col gap-2.5">
                  <label className="text-xs font-semibold text-foreground">Display Name</label>
                  <input
                    type="text"
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value)}
                    className="h-9.5 rounded-xl border border-border bg-background px-3 text-sm text-foreground focus:outline-none focus:border-foreground"
                  />
                </div>

                <div className="flex flex-col gap-2.5">
                  <label className="text-xs font-semibold text-foreground">Bio</label>
                  <textarea
                    value={bioDraft}
                    onChange={(e) => setBioDraft(e.target.value)}
                    rows={2}
                    placeholder="A line about your taste..."
                    className="w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => void handleSaveIdentity()}
                  disabled={!nameDraft.trim()}
                  className="h-9.5 px-4 rounded-xl bg-foreground text-background text-xs font-semibold disabled:opacity-40 cursor-pointer inline-flex items-center gap-1.5 self-start"
                >
                  {savedFlash ? <Check className="size-3.5" /> : null}
                  <span>{savedFlash ? "Saved" : "Save Profile"}</span>
                </button>

                <div className="flex items-center justify-between rounded-2xl border border-border bg-background/60 px-3.5 py-2.5">
                  <div>
                    <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                      <Sparkles className="size-3.5 text-[#10b981]" />
                      <span>{planLabel}</span>
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {plan === "pro" ? "Unlimited circles, bridges & deep soundtracks" : "Free tier"}
                    </div>
                  </div>
                  <Link
                    href="/pricing"
                    className="h-8 px-3 rounded-full border border-border bg-card hover:bg-secondary text-xs font-semibold text-foreground inline-flex items-center"
                  >
                    {plan === "pro" ? "Manage" : "Upgrade"}
                  </Link>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground block mb-2">Feed Formats</label>
                  <div className="flex items-center gap-2">
                    {FORMAT_OPTIONS.map((fmt) => {
                      const active = config.preferredFormats.includes(fmt.id)
                      return (
                        <button
                          key={fmt.id}
                          type="button"
                          onClick={() => {
                            const exists = config.preferredFormats.includes(fmt.id)
                            if (exists && config.preferredFormats.length === 1) return
                            updateConfig({
                              preferredFormats: exists
                                ? config.preferredFormats.filter((f) => f !== fmt.id)
                                : [...config.preferredFormats, fmt.id],
                            })
                          }}
                          className={`flex-1 h-9 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? "bg-foreground text-background border-foreground"
                              : "bg-background text-muted-foreground border-border hover:text-foreground"
                          }`}
                        >
                          {fmt.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground block mb-2">AI Engine</label>
                  <div className="grid grid-cols-2 gap-2">
                    {ENGINE_OPTIONS.map((opt) => {
                      const isNano = opt.id === "prefer_on_device"
                      const nanoUnavailable = isNano && nanoState === "unavailable"
                      const active = config.defaultRoutingMode === opt.id
                      const Icon = opt.icon
                      const sub = isNano
                        ? nanoState === "checking"
                          ? "Checking..."
                          : nanoState === "ready"
                            ? "On-Device - Detected"
                            : "Not in this browser"
                        : opt.sub
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={nanoUnavailable}
                          onClick={() => updateConfig({ defaultRoutingMode: opt.id })}
                          className={`flex flex-col items-start gap-1.5 rounded-2xl border px-3.5 py-3 text-left transition-colors ${
                            nanoUnavailable
                              ? "border-border bg-background opacity-50 cursor-not-allowed"
                              : active
                                ? "border-foreground bg-foreground text-background cursor-pointer"
                                : "border-border bg-background text-foreground hover:bg-secondary cursor-pointer"
                          }`}
                        >
                          <span className="flex items-center gap-1.5 text-xs font-semibold">
                            <Icon className="size-3.5" />
                            <span>{opt.label}</span>
                          </span>
                          <span
                            className={`text-[10px] font-medium uppercase tracking-wider ${
                              active && !nanoUnavailable ? "opacity-75" : "text-muted-foreground"
                            }`}
                          >
                            {sub}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1.5 leading-relaxed">
                    {config.defaultRoutingMode === "prefer_on_device"
                      ? nanoState === "ready"
                        ? ENGINE_OPTIONS[0].hint
                        : "Gemini Nano is not available in this browser (desktop Chrome only), so AI features will use the cloud until it is."
                      : ENGINE_OPTIONS[1].hint}
                  </p>

                  {quota && (
                    <div className="mt-3 rounded-2xl border border-border bg-background/60 px-3.5 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-foreground">
                          Cloud AI today
                        </span>
                        <span className="text-[11px] font-semibold text-muted-foreground">
                          {quota.used} of {quota.limit} used
                        </span>
                      </div>
                      <div className="mt-2 flex gap-1">
                        {Array.from({ length: quota.limit }).map((_, i) => (
                          <span
                            key={i}
                            className={`h-1.5 flex-1 rounded-full ${
                              i < quota.limit - quota.used ? "bg-[#10b981]" : "bg-border"
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[10.5px] text-muted-foreground mt-1.5 leading-relaxed">
                        {quota.used >= quota.limit
                          ? "Daily limit reached - Gemini Nano keeps working on-device, and the counter resets at midnight."
                          : "On-device Gemini Nano generations are unlimited and never count against this."}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-border/70">
                  <button
                    type="button"
                    onClick={handleClearVault}
                    className="flex-1 h-9 px-3 rounded-full border border-border bg-background hover:bg-destructive/10 hover:text-destructive text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Trash2 className="size-3.5" />
                    <span>Clear Vault</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
