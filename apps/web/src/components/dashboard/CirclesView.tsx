"use client"

import React, { useEffect, useMemo, useState } from "react"
import { Copy, Plus, RefreshCw, UserPlus, Users } from "lucide-react"
import type { SocialCircleRoomType } from "@media-graph/shared"
import { useThemeMode } from "@/hooks/useThemeMode"
import { useAuth } from "@/hooks/useAuth"
import { useAppConfig } from "@/hooks/useAppConfig"
import {
  createCircleRoom,
  isSimulatedMember,
  joinCircleByInviteCode,
  subscribeUserCircles,
  synthesizeGroupCentroidConsensus,
  updateCircleRoom,
} from "@/lib/circlesStore"
import { getCachedGeneration, setCachedGeneration } from "@/lib/generationCache"
import {
  consumeQuotaOp,
  DailyQuotaError,
  QUOTA_DENIED_DESCRIPTION,
  QUOTA_DENIED_TITLE,
  newOperationId,
} from "@/lib/dailyQuota"
import {
  subscribePlaylists,
  upsertLibraryItem,
  upsertPlaylist,
  type VaultPlaylist,
} from "@/lib/vaultStore"
import {
  CIRCLE_DEFAULT_COVERS,
  ROOM_META,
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
import InviteCircleModal from "./circles/InviteCircleModal"

export interface CirclesViewProps {
  onNotify: (msg: string) => void
}

function pickKey(pick: { mediaType: string; title: string }): string {
  return `${pick.mediaType}::${pick.title.trim().toLowerCase()}`
}

function getPresentMembers(circle: SocialCircle) {
  return circle.members.filter(
    (m) =>
      m.activeTonight &&
      (circle.simulationEnabled !== false || !isSimulatedMember(circle, m)),
  )
}

async function enrichCirclePickCover(
  title: string,
  mediaType: string,
  fallback: string,
): Promise<string> {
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
  return fallback
}

export default function CirclesView({ onNotify }: CirclesViewProps) {
  const { user } = useAuth()
  const { isDark } = useThemeMode()
  const { config } = useAppConfig()
  const [circles, setCircles] = useState<SocialCircle[]>([])
  const [activeCircleId, setActiveCircleId] = useState<string>("")
  const [picks, setPicks] = useState<ConsensusCard[]>([])
  const [focusedPickIdx, setFocusedPickIdx] = useState(0)
  const [loading, setLoading] = useState(false)
  const [savedListDone, setSavedListDone] = useState(false)
  const [savedPickIds, setSavedPickIds] = useState<string[]>([])
  const [modalOpen, setModalOpen] = useState<"create" | "join" | "members" | null>(null)
  const [inviteOpen, setInviteOpen] = useState(false)
  const [inviteCircle, setInviteCircle] = useState<SocialCircle | null>(null)
  const [aiFallback, setAiFallback] = useState(false)

  useEffect(() => {
    return subscribeUserCircles(user?.uid, (nextCircles) => {
      setCircles(nextCircles)
      setActiveCircleId((prev) =>
        nextCircles.some((c) => c.id === prev) ? prev : nextCircles[0]?.id || "",
      )
    })
  }, [user?.uid])

  const activeCircleIndex = useMemo(
    () => Math.max(0, circles.findIndex((c) => c.id === activeCircleId)),
    [circles, activeCircleId],
  )

  const activeCircle = circles[activeCircleIndex]

  const activeMembers = useMemo(
    () => (activeCircle ? getPresentMembers(activeCircle) : []),
    [activeCircle],
  )

  const synthesizeCircle = async (
    circle: SocialCircle,
    customGoal?: string,
    force = false,
  ) => {
    const present = getPresentMembers(circle)
    if (present.length === 0) {
      setPicks([])
      return
    }

    const cacheKey = `${circle.id}::${present.map((m) => m.uid).sort().join(",")}`
    if (!customGoal && !force) {
      const cached = await getCachedGeneration<ConsensusCard[]>(user?.uid, "consensus", cacheKey)
      if (cached && cached.length > 0) {
        setPicks(cached)
        setFocusedPickIdx(0)
        return
      }
    }

    const preferLocalScoring = config.defaultRoutingMode === "prefer_on_device"
    if (!preferLocalScoring) {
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
    setSavedListDone(false)
    setFocusedPickIdx(0)
    try {
      const { picks: consensusPicks, telemetry } = await synthesizeGroupCentroidConsensus(
        circle,
        present,
        customGoal,
        user?.uid,
        { preferLocalScoring },
      )
      setAiFallback(Boolean(telemetry.usedFallback))
      const covers = await Promise.all(
        consensusPicks.map((pick, idx) =>
          enrichCirclePickCover(
            pick.title,
            pick.mediaType,
            CIRCLE_DEFAULT_COVERS[(idx + circle.name.length) % CIRCLE_DEFAULT_COVERS.length],
          ),
        ),
      )
      const docVotes = circle.votes ?? {}
      const myUid = user?.uid ?? ""
      const built: ConsensusCard[] = consensusPicks.map((pick, idx) => {
        const voters = docVotes[pickKey(pick)] ?? []
        return {
          ...pick,
          id: pickKey(pick),
          coverUrl: covers[idx],
          votes: voters.length,
          userVoted: Boolean(myUid) && voters.includes(myUid),
        }
      })
      setPicks(built)
      if (!customGoal) {
        await setCachedGeneration(user?.uid, "consensus", cacheKey, built)
      }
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
      CIRCLE_DEFAULT_COVERS.map((fallbackCover, idx) => {
        const pick = picks[idx % Math.max(1, picks.length)]
        return {
          image: pick?.coverUrl || fallbackCover,
          title: pick?.title || activeCircle?.name || "Media Graph",
        }
      }),
    [picks, activeCircle?.name],
  )

  const toggleMemberTonight = (uid: string) => {
    if (!activeCircle) return
    const updatedCircle: SocialCircle = {
      ...activeCircle,
      members: activeCircle.members.map((m) =>
        m.uid === uid ? { ...m, activeTonight: !m.activeTonight } : m,
      ),
    }
    setCircles((prev) => prev.map((c) => (c.id === updatedCircle.id ? updatedCircle : c)))
    void updateCircleRoom(user?.uid, updatedCircle)
    synthesizeCircle(updatedCircle)
  }

  const toggleSimulation = (enabled: boolean) => {
    if (!activeCircle) return
    const updatedCircle: SocialCircle = { ...activeCircle, simulationEnabled: enabled }
    setCircles((prev) => prev.map((c) => (c.id === updatedCircle.id ? updatedCircle : c)))
    void updateCircleRoom(user?.uid, updatedCircle)
    synthesizeCircle(updatedCircle)
  }

  const handleVote = (pickId: string) => {
    if (!activeCircle || !user?.uid) return
    const pick = picks.find((p) => p.id === pickId)
    if (!pick) return
    const key = pickKey(pick)
    const docVotes = activeCircle.votes ?? {}
    const voters = docVotes[key] ?? []
    const nextVoters = voters.includes(user.uid)
      ? voters.filter((v) => v !== user.uid)
      : [...voters, user.uid]
    const nextVotes: Record<string, string[]> = { ...docVotes, [key]: nextVoters }
    const updatedCircle: SocialCircle = { ...activeCircle, votes: nextVotes }
    setCircles((prev) => prev.map((c) => (c.id === updatedCircle.id ? updatedCircle : c)))
    void updateCircleRoom(user.uid, updatedCircle)
    setPicks((prev) =>
      prev.map((p) =>
        p.id === pickId
          ? {
              ...p,
              userVoted: nextVoters.includes(user.uid),
              votes: nextVoters.length,
            }
          : p,
      ),
    )
  }

  const handleLockPick = (title: string) => {
    if (!activeCircle) return
    const updatedCircle: SocialCircle = { ...activeCircle, lockedTitle: title }
    setCircles((prev) => prev.map((c) => (c.id === updatedCircle.id ? updatedCircle : c)))
    void updateCircleRoom(user?.uid, updatedCircle)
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
      void upsertPlaylist(user?.uid, newPlaylist)
      setSavedListDone(true)
      onNotify(`Saved "${newPlaylist.name}" to My Vault → Playlists`)
      return
    }

    for (let idx = 0; idx < picks.length; idx++) {
      const p = picks[idx]
      void upsertLibraryItem(user?.uid, {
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
      })
    }
    setSavedListDone(true)
    const dest = activeCircle.roomType === "book_club" ? "Reading List" : "Watchlist"
    onNotify(`Saved ${picks.length} ${activeCircle.name} picks to My Vault → ${dest}`)
  }

  const handleSavePickToVault = (pick: ConsensusCard) => {
    if (!activeCircle) return
    if (pick.mediaType === "music") {
      const trackId = `tr-${pick.id}`
      const unsub = subscribePlaylists(user?.uid, (currentPlaylists) => {
        unsub()
        const targetName = `${activeCircle.name} Mix`
        const existingPl = currentPlaylists.find((p) => p.name === targetName)
        const newTrack = {
          id: trackId,
          title: pick.title,
          artist: pick.creator,
          duration: "",
          coverUrl: pick.coverUrl,
        }
        const updatedPl: VaultPlaylist = existingPl
          ? {
              ...existingPl,
              tracks: existingPl.tracks.some((t) => t.id === trackId)
                ? existingPl.tracks
                : [newTrack, ...existingPl.tracks],
            }
          : {
              id: `pl-${Date.now()}`,
              name: targetName,
              description: `Group consensus picks from ${activeCircle.name}.`,
              vibeTag: pick.sharedVibes[0] || "circle-mix",
              tracks: [newTrack],
            }
        void upsertPlaylist(user?.uid, updatedPl)
      })
    } else {
      void upsertLibraryItem(user?.uid, {
        id: `circle-pick-${activeCircle.id}-${pick.id}`,
        canonicalId: pick.id,
        title: pick.title,
        mediaType: pick.mediaType,
        creator: pick.creator,
        coverUrl: pick.coverUrl,
        vibeTags: [...pick.sharedVibes, "circle-consensus"],
        moodSummary: pick.reason,
        curatorNote: `Consensus pick for ${activeCircle.name}`,
        pacing: "measured",
        inferenceSource: "cloud",
        createdAt: Date.now(),
      })
    }
    setSavedPickIds((prev) => (prev.includes(pick.id) ? prev : [...prev, pick.id]))
    onNotify(`Added to My Vault: "${pick.title}"`)
  }

  const openInviteModal = (circle: SocialCircle) => {
    setInviteCircle(circle)
    setInviteOpen(true)
  }

  const handleCreateCircle = async (name: string, roomType: SocialCircleRoomType) => {
    const created = await createCircleRoom(
      user?.uid,
      user?.displayName || "You",
      name,
      roomType,
    )
    setCircles((prev) => [created, ...prev])
    setActiveCircleId(created.id)
    setModalOpen(null)
    openInviteModal(created)
    onNotify(`Created "${created.name}"`)
  }

  const handleJoinCircle = async (code: string) => {
    const result = await joinCircleByInviteCode(
      user?.uid,
      user?.displayName || "You",
      code,
    )
    if (!result) {
      onNotify("No circle found with that code")
      return
    }
    const { circle, status } = result
    setCircles((prev) => [circle, ...prev.filter((c) => c.id !== circle.id)])
    setActiveCircleId(circle.id)
    setModalOpen(null)
    onNotify(
      status === "existing"
        ? `Switched to "${circle.name}"`
        : `Joined "${circle.name}"`,
    )
  }

  if (!activeCircle) {
    return (
      <div className="relative w-full min-h-[72vh] flex items-center justify-center py-12">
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

        <div className="relative z-10 w-full md:mt-14">
          <EmptyState
            icon={<Users className="size-6" />}
            title="You're not in any Social Circles yet"
            description="Create a Watch Night, Book Club, or Listening Circle and invite friends—or join an existing circle with a code."
            actionLabel="Create a Circle"
            onAction={() => setModalOpen("create")}
            secondaryLabel="Join with Code"
            onSecondaryAction={() => setModalOpen("join")}
          />
        </div>

        <CircleModals
          modalOpen={modalOpen}
          onClose={() => setModalOpen(null)}
          onSwitchTab={setModalOpen}
          activeCircle={null}
          onToggleMemberTonight={() => {}}
          onToggleSimulation={() => {}}
          onOpenInvite={() => {}}
          onCreateCircle={handleCreateCircle}
          onJoinCircle={handleJoinCircle}
        />

        <InviteCircleModal
          open={inviteOpen}
          onClose={() => setInviteOpen(false)}
          circle={inviteCircle}
          onNotify={onNotify}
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
            onClick={() => openInviteModal(activeCircle)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary/70 hover:bg-secondary text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            title="View circle invite code"
          >
            <span>{activeCircle.inviteCode}</span>
            <Copy className="size-3" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {aiFallback && (
            <span
              className="h-8 px-3 rounded-full border border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[11px] font-medium inline-flex items-center"
              title="AI engine unreachable, picks came from the built-in catalog"
            >
              Built-in catalog
            </span>
          )}
          <button
            type="button"
            onClick={() => synthesizeCircle(activeCircle, undefined, true)}
            disabled={loading}
            className="h-8 px-3 rounded-full border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            title="Run consensus for present members"
          >
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">
              {loading ? "Synthesizing" : "Run Consensus"}
            </span>
          </button>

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
              savedPickIds={savedPickIds}
              onRefresh={() => synthesizeCircle(activeCircle)}
              onLockPick={handleLockPick}
              onVote={handleVote}
              onSavePick={handleSavePickToVault}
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
        onToggleSimulation={toggleSimulation}
        onOpenInvite={() => {
          setModalOpen(null)
          openInviteModal(activeCircle)
        }}
        onCreateCircle={handleCreateCircle}
        onJoinCircle={handleJoinCircle}
      />

      <InviteCircleModal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        circle={inviteCircle}
        onNotify={onNotify}
      />
    </div>
  )
}
