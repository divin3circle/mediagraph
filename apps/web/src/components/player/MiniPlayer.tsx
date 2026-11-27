"use client"

import React, { useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Pause, Play, X } from "lucide-react"
import { useAudioPlayer } from "./AudioPlayerProvider"

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "0:00"
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${s.toString().padStart(2, "0")}`
}

function parseDurationLabel(label?: string): number {
  if (!label) return 0
  const parts = label.split(":").map((p) => Number(p))
  if (parts.length === 0 || parts.some((n) => !Number.isFinite(n))) return 0
  return parts.reduce((acc, n) => acc * 60 + n, 0)
}

export default function MiniPlayer() {
  const { currentTrack, isPlaying, currentTime, duration, togglePlay, seek, close } =
    useAudioPlayer()
  const barRef = useRef<HTMLDivElement | null>(null)
  const [dragTime, setDragTime] = useState<number | null>(null)

  const effectiveDuration =
    duration > 0 && Number.isFinite(duration)
      ? duration
      : parseDurationLabel(currentTrack?.duration)
  const displayTime = dragTime ?? currentTime
  const progress = effectiveDuration > 0 ? Math.min(1, displayTime / effectiveDuration) : 0

  const seekFromPointer = (clientX: number) => {
    const bar = barRef.current
    if (!bar || effectiveDuration <= 0) return
    const rect = bar.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width))
    const next = ratio * effectiveDuration
    setDragTime(next)
    seek(next)
  }

  return (
    <div className="fixed bottom-4 inset-x-0 z-40 flex justify-center px-4 pointer-events-none">
      <AnimatePresence>
        {currentTrack ? (
          <motion.div
            key="mini-player"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className="pointer-events-auto w-full max-w-xl rounded-2xl border border-border/80 bg-card/85 backdrop-blur-xl shadow-[0_16px_40px_rgba(0,0,0,0.28)] px-3 py-2.5"
          >
            <div className="flex items-center gap-3">
              <img
                src={currentTrack.coverUrl}
                alt={currentTrack.title}
                className="size-10 rounded-xl object-cover shrink-0"
              />
              <div className="flex-1 min-w-0 flex flex-col">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm font-semibold truncate">{currentTrack.title}</span>
                  {isPlaying ? (
                    <span className="flex items-end gap-[2px] h-2.5 shrink-0" aria-hidden>
                      {[0, 1, 2].map((i) => (
                        <motion.span
                          key={i}
                          className="block w-[2.5px] rounded-full bg-foreground/70"
                          animate={{ height: [3, 9, 4, 8, 3] }}
                          transition={{
                            duration: 0.8 + i * 0.15,
                            repeat: Infinity,
                            ease: "easeInOut",
                          }}
                        />
                      ))}
                    </span>
                  ) : null}
                </div>
                <span className="text-xs text-muted-foreground truncate">
                  {currentTrack.artist}
                </span>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-[10px] tabular-nums text-muted-foreground shrink-0">
                    {formatTime(displayTime)}
                  </span>
                  <div
                    ref={barRef}
                    className="flex-1 h-1 rounded-full bg-secondary cursor-pointer touch-none"
                    onPointerDown={(e) => {
                      if (effectiveDuration <= 0) return
                      e.currentTarget.setPointerCapture(e.pointerId)
                      seekFromPointer(e.clientX)
                    }}
                    onPointerMove={(e) => {
                      if (e.buttons !== 1) return
                      seekFromPointer(e.clientX)
                    }}
                    onPointerUp={(e) => {
                      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                        e.currentTarget.releasePointerCapture(e.pointerId)
                      }
                      setDragTime(null)
                    }}
                    onPointerCancel={() => setDragTime(null)}
                  >
                    <div
                      className="h-full rounded-full bg-foreground/80"
                      style={{ width: `${progress * 100}%` }}
                    />
                  </div>
                  <span className="text-[10px] tabular-nums text-muted-foreground shrink-0">
                    {formatTime(effectiveDuration)}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? "Pause" : "Play"}
                  className="size-9 rounded-full bg-foreground text-background flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity"
                >
                  {isPlaying ? (
                    <Pause className="size-4" />
                  ) : (
                    <Play className="size-4 ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={close}
                  aria-label="Close player"
                  className="size-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
