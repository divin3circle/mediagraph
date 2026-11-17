"use client"

import React, { useEffect, useMemo, useState } from "react"
import { Copy, Plus, UserPlus, Users } from "lucide-react"
import {
  generateGroupConsensus,
  type RoomMemberProfile,
  type SocialCircleRoomType,
} from "@media-graph/shared"
import { getFirebaseServices } from "@/lib/firebase"
import { useThemeMode } from "@/hooks/useThemeMode"
import { readStorageJson, STORAGE_KEYS, writeStorageJson } from "@/lib/storage"
import {
  CIRCLE_COVER_POOL,
  CIRCLE_IMG_BASE,
  ROOM_META,
  SEED_CIRCLES,
  type ConsensusCard,
  type SocialCircle,
} from "@/mock/circlesData"
import DriftWall, { type DriftWallItem } from "@/components/ui/DriftWall"
import OptionWheel from "@/components/ui/OptionWheel"
import SoundtrackPromptInput, {
  type SoundtrackAttachment,
} from "@/components/ui/SoundtrackPromptInput"
import EmptyState from "@/components/ui/EmptyState"
import CircleModals from "./circles/CircleModals"
import ConsensusSpotlightCard from "./circles/ConsensusSpotlightCard"
import type { VaultPlaylist } from "./VaultView"

export interface CirclesViewProps {
  onNotify: (msg: string) => void
}

export default function CirclesView({ onNotify }: CirclesViewProps) {
  const { isDark } = useThemeMode()
  const [circles, setCircles] = useState<SocialCircle[]>(SEED_CIRCLES)
  const [activeCircleId, setActiveCircleId] = useState<string>(SEED_CIRCLES[0].id)
  const [picks, setPicks] = useState<ConsensusCard[]>([])
  const [focusedPickIdx, setFocusedPickIdx] = useState(0)
  const [loading, setLoading] = useState(false)
  const [savedListDone, setSavedListDone] = useState(false)
  const [modalOpen, setModalOpen] = useState<"create" | "join" | "members" | null>(null)

  useEffect(() => {
    const saved = readStorageJson<SocialCircle[] | null>(STORAGE_KEYS.CIRCLES, null)
    if (saved && Array.isArray(saved)) {
      setCircles(saved)
      if (saved[0]) setActiveCircleId(saved[0].id)
    }
  }, [])

  const persistCircles = (next: SocialCircle[]) => {
    setCircles(next)
    writeStorageJson(STORAGE_KEYS.CIRCLES, next)
  }

  const activeCircleIndex = useMemo(
    () => Math.max(0, circles.findIndex((c) => c.id === activeCircleId)),
    [circles, activeCircleId],
  )

  const activeCircle = circles[activeCircleIndex]

  const activeMembers = useMemo(
    () => (activeCircle ? activeCircle.members.filter((m) => m.activeTonight) : []),
    [activeCircle],
  )

  const synthesizeCircle = async (circle: SocialCircle, customGoal?: string) => {
    const present = circle.members.filter((m) => m.activeTonight)
    if (present.length === 0) {
      setPicks([])
      return
    }
    setLoading(true)
    setSavedListDone(false)
    setFocusedPickIdx(0)
    try {
      const { app } = getFirebaseServices()
      const memberProfiles: RoomMemberProfile[] = present.map((m) => ({
        userId: m.userId || m.uid,
        displayName: m.displayName,
        avatarPic: m.avatarPic || "",
        topVibes: m.topVibes,
        sampleTitles: m.sampleTitles,
      }))
      const res = await generateGroupConsensus(circle.roomType, memberProfiles, app, customGoal)
      const built: ConsensusCard[] = res.data.map((pick, idx) => ({
        ...pick,
        id: `${circle.id}-pick-${idx}-${Date.now()}`,
        coverUrl: `${CIRCLE_IMG_BASE}${
          CIRCLE_COVER_POOL[(idx + circle.name.length) % CIRCLE_COVER_POOL.length]
        }.webp`,
        votes: Math.max(1, present.length - idx),
        userVoted: idx === 0,
      }))
      setPicks(built)
      if (customGoal) onNotify(`Updated consensus for "${circle.name}"`)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (activeCircle) synthesizeCircle(activeCircle)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCircle?.id])

  const wallItems = useMemo<DriftWallItem[]>(
    () =>
      CIRCLE_COVER_POOL.map((key, idx) => ({
        image: `${CIRCLE_IMG_BASE}${key}.webp`,
        title: picks[idx % Math.max(1, picks.length)]?.title || activeCircle?.name || "Media Graph",
      })),
    [picks, activeCircle?.name],
  )

  const toggleMemberTonight = (uid: string) => {
    if (!activeCircle) return
    const updated = circles.map((c) => {
      if (c.id !== activeCircle.id) return c
      return {
        ...c,
        members: c.members.map((m) =>
          m.uid === uid ? { ...m, activeTonight: !m.activeTonight } : m,
        ),
      }
    })
    persistCircles(updated)
    const target = updated.find((c) => c.id === activeCircle.id)
    if (target) synthesizeCircle(target)
  }

  const handleVote = (pickId: string) => {
    setPicks((prev) =>
      prev.map((p) =>
        p.id === pickId
          ? {
              ...p,
              userVoted: !p.userVoted,
              votes: p.userVoted ? Math.max(0, p.votes - 1) : p.votes + 1,
            }
          : p,
      ),
    )
  }

  const handleLockPick = (title: string) => {
    if (!activeCircle) return
    persistCircles(
      circles.map((c) => (c.id === activeCircle.id ? { ...c, lockedTitle: title } : c)),
    )
    onNotify(`Locked "${title}" for ${activeCircle.name}`)
  }

  const handleSaveGroupListToVault = () => {
    if (!activeCircle || !picks.length) return
    if (activeCircle.roomType === "listening_circle") {
      const newPlaylist: VaultPlaylist = {
        id: "pl-" + Date.now(),
        name: `${activeCircle.name} Mix`,
        description: `Group consensus playlist bridging ${activeMembers.map((m) => m.displayName).join(", ")}.`,
        vibeTag: picks[0]?.sharedVibes[0] || "circle-mix",
        tracks: picks.map((p, i) => ({
          id: p.id,
          title: p.title,
          artist: p.creator,
          duration: ["4:18", "5:04", "3:52"][i % 3],
          coverUrl: p.coverUrl,
        })),
      }
      const existing = readStorageJson<VaultPlaylist[]>(STORAGE_KEYS.PLAYLISTS, [])
      writeStorageJson(STORAGE_KEYS.PLAYLISTS, [newPlaylist, ...existing])
      setSavedListDone(true)
      onNotify(`Saved "${newPlaylist.name}" to My Vault → Playlists`)
      return
    }

    const existing = readStorageJson<Array<{ id: string; title: string }>>(STORAGE_KEYS.LIBRARY, [])
    const newItems = picks
      .filter((p) => !existing.some((e) => e.title.toLowerCase() === p.title.toLowerCase()))
      .map((p, idx) => ({
        id: `circle-save-${Date.now()}-${idx}`,
        title: p.title,
        creator: p.creator,
        mediaType: p.mediaType,
        coverUrl: p.coverUrl,
        vibeTags: p.sharedVibes,
        moodSummary: p.reason,
        curatorNote: `Consensus pick for ${activeCircle.name}`,
        pacing: "measured",
        canonicalId: `circle-${p.mediaType}-${Date.now()}-${idx}`,
        inferenceSource: "cloud",
        createdAt: Date.now(),
      }))
    writeStorageJson(STORAGE_KEYS.LIBRARY, [...newItems, ...existing])
    setSavedListDone(true)
    const dest = activeCircle.roomType === "book_club" ? "Reading List" : "Watchlist"
    onNotify(`Saved ${picks.length} ${activeCircle.name} picks to My Vault → ${dest}`)
  }

  const handleCreateCircle = (name: string, roomType: SocialCircleRoomType) => {
    const code = `MG-${Math.random().toString(36).substring(2, 6).toUpperCase()}`
    const created: SocialCircle = {
      id: "circle-" + Date.now(),
      name,
      roomType,
      inviteCode: code,
      members: [
        {
          uid: "u-you",
          displayName: "You",
          initials: "YO",
          accent: "#10b981",
          topVibes: ["slow-burn", "analog-warmth"],
          sampleTitles: ["Dune", "Past Lives"],
          activeTonight: true,
        },
        {
          uid: "u-guest",
          displayName: "Maya",
          initials: "MY",
          accent: "#8b5cf6",
          topVibes: ["quiet-longing", "liminal-architecture"],
          sampleTitles: ["Her", "After Yang"],
          activeTonight: true,
        },
      ],
    }
    persistCircles([created, ...circles])
    setActiveCircleId(created.id)
    setModalOpen(null)
    onNotify(`Created "${created.name}" (${code})`)
  }

  const handleJoinCircle = (code: string) => {
    const existing = circles.find((c) => c.inviteCode.toUpperCase() === code)
    if (existing) {
      setActiveCircleId(existing.id)
      setModalOpen(null)
      onNotify(`Switched to "${existing.name}"`)
      return
    }
    const joined: SocialCircle = {
      id: "circle-" + Date.now(),
      name: `Circle ${code.slice(-4)}`,
      roomType: "mixed",
      inviteCode: code,
      members: SEED_CIRCLES[0].members,
    }
    persistCircles([joined, ...circles])
    setActiveCircleId(joined.id)
    setModalOpen(null)
    onNotify(`Joined circle ${code}`)
  }

  if (!activeCircle) {
    return (
      <div className="w-full py-12">
        <EmptyState
          icon={<Users className="size-6" />}
          title="You're not in any Social Circles yet"
          description="Create a Watch Night, Book Club, or Listening Circle and invite friends—or join an existing circle with a code."
          actionLabel="Create a Circle"
          onAction={() => setModalOpen("create")}
          secondaryLabel="Join with Code"
          onSecondaryAction={() => setModalOpen("join")}
        />
        <CircleModals
          modalOpen={modalOpen}
          onClose={() => setModalOpen(null)}
          onSwitchTab={setModalOpen}
          activeCircle={SEED_CIRCLES[0]}
          onToggleMemberTonight={() => {}}
          onCreateCircle={handleCreateCircle}
          onJoinCircle={handleJoinCircle}
        />
      </div>
    )
  }

  const RoomIcon = ROOM_META[activeCircle.roomType].icon

  return (
    <div className="relative w-full flex flex-col gap-4 pb-8 min-w-0">
      {/* FULL-SCREEN DRIFTWALL BACKGROUND + ADAPTIVE BLUR */}
      <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
        <DriftWall
          items={wallItems}
          columns={5}
          tileWidth={210}
          tileHeight={140}
          gap={18}
          speed={26}
          dim={0.55}
          fade={0.55}
          overlayColor={isDark ? "#09090b" : "#f4f4f5"}
        />
        <div
          className={`absolute inset-0 ${
            isDark
              ? "backdrop-blur-[10px] bg-background/40"
              : "backdrop-blur-[4px] bg-background/25"
          }`}
        />
      </div>

      {/* MINIMAL TOP BAR */}
      <div className="relative z-10 md:mt-24 flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-card border border-border text-xs font-semibold text-foreground">
            <RoomIcon className="size-3.5 text-muted-foreground" />
            <span>{ROOM_META[activeCircle.roomType].label}</span>
          </span>

          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(
                  `Join my "${activeCircle.name}" circle on Media Graph: ${activeCircle.inviteCode}`,
                )
              } catch {}
              onNotify(`Copied invite code ${activeCircle.inviteCode}`)
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary/70 hover:bg-secondary text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            title="Copy circle invite code"
          >
            <span>{activeCircle.inviteCode}</span>
            <Copy className="size-3" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setModalOpen("members")}
            className="h-8 px-3 rounded-full border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Users className="size-3.5" />
            <span>
              {activeMembers.length}/{activeCircle.members.length} Active
            </span>
          </button>

          <button
            type="button"
            onClick={() => setModalOpen("join")}
            className="h-8 px-3 rounded-full border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary inline-flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="size-3.5" />
            <span className="hidden sm:inline">Join</span>
          </button>

          <button
            type="button"
            onClick={() => setModalOpen("create")}
            className="h-8 px-3.5 rounded-full bg-foreground text-background text-xs font-semibold hover:opacity-90 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="size-3.5" />
            <span>New</span>
          </button>
        </div>
      </div>

      {/* OPEN STAGE: OPTIONWHEEL + EXPANDED CONSENSUS SPOTLIGHT */}
      <div className="relative z-10 min-h-[480px] flex flex-col justify-center">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-6 py-2 sm:py-4">
          <div className="lg:col-span-5 flex flex-col">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-muted-foreground pl-3 sm:pl-6 mb-1">
              Spin or click to switch circle
            </div>
            <div className="h-[190px] sm:h-[260px] lg:h-[360px] w-full">
              <OptionWheel
                items={circles.map((c) => c.name)}
                defaultSelected={activeCircleIndex}
                textColor={isDark ? "#71717a" : "#71717a"}
                activeColor={isDark ? "#ffffff" : "#120f17"}
                fontSize={1.75}
                spacing={1.55}
                tilt={7}
                blur={1.6}
                fade={0.28}
                inset={20}
                onChange={(idx) => {
                  const target = circles[idx]
                  if (target && target.id !== activeCircleId) setActiveCircleId(target.id)
                }}
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex justify-end">
            <ConsensusSpotlightCard
              activeCircle={activeCircle}
              picks={picks}
              focusedPickIdx={focusedPickIdx}
              onSelectPickIdx={setFocusedPickIdx}
              loading={loading}
              isDark={isDark}
              savedListDone={savedListDone}
              onRefresh={() => synthesizeCircle(activeCircle)}
              onLockPick={handleLockPick}
              onVote={handleVote}
              onSaveGroupList={handleSaveGroupListToVault}
              onOpenMembers={() => setModalOpen("members")}
            />
          </div>
        </div>
      </div>

      {/* FLOATING PROMPT INPUT */}
      <div className="relative z-10 pt-1">
        <SoundtrackPromptInput
          generating={loading}
          onStop={() => setLoading(false)}
          placeholder={`Steer ${activeCircle.name} (e.g. 'under 2 hours, no horror')...`}
          onSubmitPrompt={(prompt: string, attachments: SoundtrackAttachment[]) => {
            const note =
              attachments.length > 0
                ? `${prompt} [References: ${attachments.map((a) => a.name).join(", ")}]`
                : prompt
            synthesizeCircle(activeCircle, note)
          }}
        />
      </div>

      <CircleModals
        modalOpen={modalOpen}
        onClose={() => setModalOpen(null)}
        onSwitchTab={setModalOpen}
        activeCircle={activeCircle}
        onToggleMemberTonight={toggleMemberTonight}
        onCreateCircle={handleCreateCircle}
        onJoinCircle={handleJoinCircle}
      />
    </div>
  )
}
