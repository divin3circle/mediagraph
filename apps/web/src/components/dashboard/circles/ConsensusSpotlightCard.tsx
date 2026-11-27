"use client"

import React from "react"
import { motion } from "framer-motion"
import { BookmarkPlus, Check, Lock, RefreshCw, ThumbsUp, Users } from "lucide-react"
import HoldButton from "@/components/ui/HoldButton"
import EmptyState from "@/components/ui/EmptyState"
import Ribbon from "@/components/ui/ribbon"
import { ROOM_META, type ConsensusCard, type SocialCircle } from "@/mock/circlesData"

export interface ConsensusSpotlightCardProps {
  activeCircle: SocialCircle
  picks: ConsensusCard[]
  focusedPickIdx: number
  onSelectPickIdx: (idx: number) => void
  loading: boolean
  isDark: boolean
  savedListDone: boolean
  savedPickIds: string[]
  onRefresh: () => void
  onLockPick: (title: string) => void
  onVote: (pickId: string) => void
  onSavePick: (pick: ConsensusCard) => void
  onSaveGroupList: () => void
  onOpenMembers: () => void
}

export default function ConsensusSpotlightCard({
  activeCircle,
  picks,
  focusedPickIdx,
  onSelectPickIdx,
  loading,
  isDark,
  savedListDone,
  savedPickIds,
  onRefresh,
  onLockPick,
  onVote,
  onSavePick,
  onSaveGroupList,
  onOpenMembers,
}: ConsensusSpotlightCardProps) {
  const focusedPick = picks[focusedPickIdx] || picks[0]

  if (!focusedPick || loading) {
    return (
      <div className="w-full max-w-2xl">
        <EmptyState
          loading={loading}
          loadingLabel="Synthesizing circle…"
          icon={<Users className="size-5" />}
          title="No active consensus picks yet"
          description="Include at least one member or re-synthesize to generate shared picks for this circle."
          actionLabel="Manage Members"
          onAction={onOpenMembers}
          secondaryLabel="Re-Synthesize"
          onSecondaryAction={onRefresh}
        />
      </div>
    )
  }

  const isLockedFocused = activeCircle.lockedTitle === focusedPick.title
  const isPickSaved = savedPickIds.includes(focusedPick.id)

  return (
    <motion.div
      key={focusedPick.id}
      initial={{ opacity: 0, y: 8, filter: "blur(4px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      className="w-full max-w-2xl rounded-[36px] border border-border backdrop-blur-xl p-6 sm:p-7 shadow-2xl flex flex-col gap-5"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          {activeCircle.name} · Group Consensus
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="h-8 px-3 rounded-full border border-border bg-background hover:bg-secondary flex items-center gap-1.5 text-xs font-medium text-foreground cursor-pointer"
          title="Re-synthesize group consensus"
          aria-label="Re-synthesize"
        >
          {loading ? <Ribbon size={14} /> : <RefreshCw className="size-3.5" />}
          <span className="hidden sm:inline">{loading ? "Synthesizing…" : "Re-Synthesize"}</span>
        </button>
      </div>

      <div className="flex items-start gap-4 sm:gap-5">
        <img
          src={focusedPick.coverUrl}
          alt={focusedPick.title}
          className="size-24 sm:size-28 rounded-2xl object-cover shrink-0 shadow-md"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-secondary text-[10.5px] font-bold uppercase tracking-wider text-foreground">
              #{focusedPickIdx + 1} · {focusedPick.mediaType}
            </span>
            <span className="text-xs font-semibold text-[#10b981]">
              {focusedPick.matchScore}% Group Fit
            </span>
            {isLockedFocused && (
              <span className="px-2 py-0.5 rounded-full bg-[#10b981] text-white text-[10px] font-bold">
                Locked
              </span>
            )}
          </div>

          <h3 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground mt-1.5 leading-tight">
            {focusedPick.title}
          </h3>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            {focusedPick.creator}
          </p>

          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {focusedPick.sharedVibes.slice(0, 3).map((v) => (
              <span
                key={v}
                className="px-2.5 py-0.5 rounded-full bg-secondary/80 text-[10.5px] font-medium text-foreground"
              >
                #{v}
              </span>
            ))}
          </div>
        </div>
      </div>

      <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed">
        {focusedPick.reason}
      </p>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-medium text-muted-foreground mr-1">
          Satisfies:
        </span>
        {focusedPick.satisfiedMembers.map((name) => (
          <span
            key={name}
            className="px-2.5 py-0.5 rounded-full bg-secondary/80 text-[11px] font-medium text-muted-foreground"
          >
            ✓ {name}
          </span>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-border/70">
        <HoldButton
          size="sm"
          holdTime={950}
          backgroundColor={isDark ? "#27272a" : "#18181b"}
          fillColor="#10b981"
          textColor="#f4f4f5"
          fillTextColor="#ffffff"
          icon={<Lock className="size-3.5" />}
          doneIcon={<Check className="size-3.5" />}
          doneLabel="Locked!"
          onHold={() => onLockPick(focusedPick.title)}
        >
          {isLockedFocused ? "Hold to Re-Lock" : "Hold to Lock Pick"}
        </HoldButton>

        <button
          type="button"
          onClick={() => onVote(focusedPick.id)}
          className={`h-9 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
            focusedPick.userVoted
              ? "bg-foreground text-background border-foreground"
              : "bg-background text-foreground border-border hover:bg-secondary"
          }`}
        >
          <ThumbsUp className="size-3.5" />
          <span>{focusedPick.votes}</span>
        </button>

        <button
          type="button"
          onClick={() => onSavePick(focusedPick)}
          disabled={isPickSaved}
          className={`h-9 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 border transition-colors ml-auto ${
            isPickSaved
              ? "bg-[#10b981]/15 text-[#10b981] border-[#10b981]/30 cursor-default"
              : "bg-background text-foreground border-border hover:bg-secondary cursor-pointer"
          }`}
        >
          {isPickSaved ? <Check className="size-3.5" /> : <BookmarkPlus className="size-3.5" />}
          <span>{isPickSaved ? "In Vault" : "Add to My Vault"}</span>
        </button>

        <button
          type="button"
          onClick={onSaveGroupList}
          className="h-9 px-3.5 rounded-full border border-border bg-background hover:bg-secondary text-xs font-semibold text-foreground inline-flex items-center gap-1.5 cursor-pointer"
        >
          {savedListDone ? <Check className="size-3.5" /> : <BookmarkPlus className="size-3.5" />}
          <span>
            {savedListDone
              ? "Saved"
              : `Save ${ROOM_META[activeCircle.roomType].listLabel}`}
          </span>
        </button>
      </div>

      {picks.length > 1 && (
        <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border/70">
          {picks.map((p, idx) => {
            const active = idx === focusedPickIdx
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPickIdx(idx)}
                className={`flex items-center gap-2 p-2 rounded-xl border text-left transition-all cursor-pointer ${
                  active
                    ? "bg-foreground text-background border-foreground shadow-xs"
                    : "bg-background/60 hover:bg-background border-border text-foreground"
                }`}
              >
                <img
                  src={p.coverUrl}
                  alt={p.title}
                  className="size-9 rounded-lg object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold truncate">{p.title}</div>
                  <div className={`text-[10px] ${active ? "opacity-75" : "text-muted-foreground"}`}>
                    #{idx + 1} · {p.matchScore}%
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      )}
    </motion.div>
  )
}
