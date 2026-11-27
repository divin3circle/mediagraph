"use client"

import React, { useEffect, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Check, Copy, MessageSquare, X } from "lucide-react"
import { ROOM_META, type SocialCircle } from "@/mock/circlesData"

export interface InviteCircleModalProps {
  open: boolean
  onClose: () => void
  circle: SocialCircle | null
  onNotify: (msg: string) => void
}

export default function InviteCircleModal({
  open,
  onClose,
  circle,
  onNotify,
}: InviteCircleModalProps) {
  const [copied, setCopied] = useState<"code" | "message" | null>(null)

  useEffect(() => {
    setCopied(null)
  }, [open, circle?.id])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(null), 2000)
    return () => window.clearTimeout(timer)
  }, [copied])

  const copyCode = async () => {
    if (!circle) return
    try {
      await navigator.clipboard.writeText(circle.inviteCode)
      setCopied("code")
      onNotify("Invite code copied to clipboard")
    } catch {}
  }

  const copyMessage = async () => {
    if (!circle) return
    try {
      await navigator.clipboard.writeText(
        `Join my "${circle.name}" circle on Media Graph: ${circle.inviteCode}`,
      )
      setCopied("message")
      onNotify("Invite message copied to clipboard")
    } catch {}
  }

  const RoomIcon = circle ? ROOM_META[circle.roomType].icon : null

  return (
    <AnimatePresence>
      {open && circle && RoomIcon && (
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
              <h3 className="text-base font-semibold text-foreground">
                Invite to {circle.name}
              </h3>
              <button
                type="button"
                onClick={onClose}
                className="size-8 rounded-full hover:bg-secondary flex items-center justify-center text-muted-foreground cursor-pointer"
                aria-label="Close modal"
              >
                <X className="size-4" />
              </button>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary/70 border border-border text-xs font-semibold text-foreground">
              <RoomIcon className="size-3.5 text-muted-foreground" />
              <span>{ROOM_META[circle.roomType].label}</span>
            </span>

            <div className="mt-4 rounded-2xl border-2 border-dashed border-[#10b981]/50 bg-[#10b981]/5 px-4 py-6 flex flex-col items-center gap-1.5">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                Invite Code
              </span>
              <span className="font-mono text-3xl font-bold tracking-[0.2em] text-foreground">
                {circle.inviteCode}
              </span>
            </div>

            <p className="text-[11px] text-muted-foreground text-center mt-3">
              Friends can join from the Join with Code tab using this code.
            </p>

            <div className="flex flex-col gap-2 mt-4">
              <button
                type="button"
                onClick={copyCode}
                className={`h-10 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  copied === "code"
                    ? "bg-[#10b981] text-white"
                    : "bg-foreground text-background hover:opacity-90"
                }`}
              >
                {copied === "code" ? (
                  <Check className="size-3.5" />
                ) : (
                  <Copy className="size-3.5" />
                )}
                <span>{copied === "code" ? "Copied" : "Copy Invite Code"}</span>
              </button>

              <button
                type="button"
                onClick={copyMessage}
                className="h-10 rounded-full border border-border bg-background hover:bg-secondary text-xs font-semibold text-foreground inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                {copied === "message" ? (
                  <Check className="size-3.5 text-[#10b981]" />
                ) : (
                  <MessageSquare className="size-3.5" />
                )}
                <span>{copied === "message" ? "Copied" : "Copy Invite Message"}</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
