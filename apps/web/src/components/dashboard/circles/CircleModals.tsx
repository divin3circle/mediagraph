"use client"

import React, { useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { UserPlus, X } from "lucide-react"
import type { SocialCircleRoomType } from "@media-graph/shared"
import { isSimulatedMember } from "@/lib/circlesStore"
import { ROOM_META, type SocialCircle } from "@/mock/circlesData"

export interface CircleModalsProps {
  modalOpen: "create" | "join" | "members" | null
  onClose: () => void
  onSwitchTab: (tab: "create" | "join") => void
  activeCircle: SocialCircle | null
  onToggleMemberTonight: (uid: string) => void
  onToggleSimulation: (enabled: boolean) => void
  onOpenInvite: () => void
  onCreateCircle: (name: string, roomType: SocialCircleRoomType) => void
  onJoinCircle: (code: string) => void
}

export default function CircleModals({
  modalOpen,
  onClose,
  onSwitchTab,
  activeCircle,
  onToggleMemberTonight,
  onToggleSimulation,
  onOpenInvite,
  onCreateCircle,
  onJoinCircle,
}: CircleModalsProps) {
  const [newName, setNewName] = useState("")
  const [newRoomType, setNewRoomType] = useState<SocialCircleRoomType>("watch_night")
  const [joinCode, setJoinCode] = useState("")
  const simulationOn = activeCircle?.simulationEnabled !== false

  return (
    <AnimatePresence>
      {modalOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-md p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[28px] border border-border bg-card p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-4">
              {modalOpen === "members" && activeCircle ? (
                <h3 className="text-base font-semibold text-foreground">
                  {activeCircle.name} · Members
                </h3>
              ) : (
                <div className="inline-flex rounded-full bg-secondary p-1 border border-border">
                  <button
                    type="button"
                    onClick={() => onSwitchTab("create")}
                    className={`px-3.5 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                      modalOpen === "create"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground"
                    }`}
                  >
                    Create Circle
                  </button>
                  <button
                    type="button"
                    onClick={() => onSwitchTab("join")}
                    className={`px-3.5 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                      modalOpen === "join"
                        ? "bg-card text-foreground shadow-xs"
                        : "text-muted-foreground"
                    }`}
                  >
                    Join with Code
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                className="size-8 rounded-full hover:bg-secondary flex items-center justify-center text-muted-foreground cursor-pointer"
                aria-label="Close modal"
              >
                <X className="size-4" />
              </button>
            </div>

            {modalOpen === "members" ? (
              !activeCircle ? null : (
              <div className="flex flex-col gap-2">
                <p className="text-xs text-muted-foreground mb-1">
                  Toggle who is joining tonight to re-synthesize consensus picks.
                </p>

                <div className="flex items-center justify-between gap-3 p-3 rounded-2xl border border-border bg-background">
                  <div>
                    <div className="text-xs font-semibold text-foreground">
                      Simulated members
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {simulationOn
                        ? "Mock members count toward consensus"
                        : "Mock members excluded from consensus"}
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={simulationOn}
                    aria-label="Toggle simulated members"
                    onClick={() => onToggleSimulation(!simulationOn)}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                      simulationOn ? "bg-[#10b981]" : "bg-secondary border border-border"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform ${
                        simulationOn ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                {activeCircle.members.map((m) => {
                  const excluded = !simulationOn && isSimulatedMember(activeCircle, m)
                  return (
                    <button
                      key={m.uid}
                      type="button"
                      disabled={excluded}
                      onClick={() => onToggleMemberTonight(m.uid)}
                      className={`flex items-center justify-between gap-2 p-3 rounded-2xl border text-left transition-colors ${
                        excluded
                          ? "bg-secondary/30 border-border/50 text-muted-foreground opacity-50 cursor-not-allowed"
                          : m.activeTonight
                            ? "bg-background border-border text-foreground cursor-pointer"
                            : "bg-secondary/40 border-border/50 text-muted-foreground opacity-60 cursor-pointer"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="size-8 rounded-full text-xs font-bold text-white flex items-center justify-center shrink-0"
                          style={{ backgroundColor: m.accent }}
                        >
                          {m.initials}
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold">{m.displayName}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {m.topVibes.map((v) => `#${v}`).join(" · ")}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {excluded && (
                          <span className="px-2 py-0.5 rounded-full bg-secondary text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            Sim
                          </span>
                        )}
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold ${
                            m.activeTonight
                              ? "bg-[#10b981]/15 text-[#10b981]"
                              : "bg-secondary text-muted-foreground"
                          }`}
                        >
                          {m.activeTonight ? "Joining" : "Muted"}
                        </span>
                      </div>
                    </button>
                  )
                })}

                <button
                  type="button"
                  onClick={onOpenInvite}
                  className="mt-1 h-9 rounded-full border border-border bg-background hover:bg-secondary text-xs font-semibold text-foreground inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <UserPlus className="size-3.5" />
                  <span>Invite with Code</span>
                </button>
              </div>
              )
            ) : modalOpen === "create" ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!newName.trim()) return
                  onCreateCircle(newName.trim(), newRoomType)
                  setNewName("")
                }}
                className="flex flex-col gap-4"
              >
                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1.5">
                    Circle Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Sunday Sci-Fi Club"
                    className="w-full h-10 rounded-xl border border-border bg-background px-3.5 text-sm text-foreground focus:outline-none focus:border-foreground"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1.5">
                    Circle Focus
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(Object.keys(ROOM_META) as SocialCircleRoomType[]).map((rt) => {
                      const meta = ROOM_META[rt]
                      const Icon = meta.icon
                      const active = newRoomType === rt
                      return (
                        <button
                          key={rt}
                          type="button"
                          onClick={() => setNewRoomType(rt)}
                          className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                            active
                              ? "bg-foreground text-background border-foreground"
                              : "bg-background text-foreground border-border hover:bg-secondary"
                          }`}
                        >
                          <Icon className="size-3.5 shrink-0" />
                          <span>{meta.label}</span>
                        </button>
                      )
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  className="h-10 rounded-full bg-foreground text-background text-xs font-semibold hover:opacity-90 cursor-pointer mt-1"
                >
                  Create &amp; Generate Invite Code
                </button>
              </form>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!joinCode.trim()) return
                  onJoinCircle(joinCode.trim().toUpperCase())
                  setJoinCode("")
                }}
                className="flex flex-col gap-4"
              >
                <div>
                  <label className="text-xs font-semibold text-foreground block mb-1.5">
                    Invite Code
                  </label>
                  <input
                    type="text"
                    required
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    placeholder="e.g. MG-WATCH-42"
                    className="w-full h-10 rounded-xl border border-border bg-background px-3.5 text-sm uppercase tracking-wider text-foreground focus:outline-none focus:border-foreground"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 rounded-full bg-foreground text-background text-xs font-semibold hover:opacity-90 cursor-pointer"
                >
                  Join Circle
                </button>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
