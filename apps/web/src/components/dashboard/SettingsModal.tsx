"use client"

import React, { useEffect, useState } from "react"
import Link from "next/link"
import { AnimatePresence, motion } from "framer-motion"
import { Check, RotateCcw, SlidersHorizontal, Sparkles, Trash2, X } from "lucide-react"
import type { MediaType } from "@media-graph/shared"
import type { AppConfig } from "@/lib/storage"

export interface SettingsModalProps {
  open: boolean
  onClose: () => void
  displayName?: string
  email?: string | null
  plan?: "explorer" | "pro" | "group"
  onSaveDisplayName?: (name: string) => Promise<void> | void
  config: AppConfig
  onUpdateConfig: (patch: Partial<AppConfig>) => void
  onClearAllData: () => void
  onRestoreDemoData: () => void
}

const FORMAT_OPTIONS: Array<{ id: MediaType; label: string }> = [
  { id: "movie", label: "Movies" },
  { id: "book", label: "Books" },
  { id: "music", label: "Music" },
]

export default function SettingsModal({
  open,
  onClose,
  displayName = "",
  email,
  plan = "explorer",
  onSaveDisplayName,
  config,
  onUpdateConfig,
  onClearAllData,
  onRestoreDemoData,
}: SettingsModalProps) {
  const [nameDraft, setNameDraft] = useState(displayName)
  const [savedName, setSavedName] = useState(false)

  useEffect(() => {
    setNameDraft(displayName)
    setSavedName(false)
  }, [displayName, open])

  const toggleFormat = (fmt: MediaType) => {
    const exists = config.preferredFormats.includes(fmt)
    if (exists && config.preferredFormats.length === 1) return
    const next = exists
      ? config.preferredFormats.filter((f) => f !== fmt)
      : [...config.preferredFormats, fmt]
    onUpdateConfig({ preferredFormats: next })
  }

  const handleNameSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nameDraft.trim() || !onSaveDisplayName) return
    await onSaveDisplayName(nameDraft.trim())
    setSavedName(true)
    setTimeout(() => setSavedName(false), 1800)
  }

  return (
    <AnimatePresence>
      {open && (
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
            className="w-full max-w-md rounded-[28px] border border-border bg-card p-6 shadow-2xl flex flex-col gap-5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="size-4 text-foreground" />
                <h3 className="text-base font-semibold text-foreground">Account Settings</h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="size-8 rounded-full hover:bg-secondary flex items-center justify-center text-muted-foreground cursor-pointer"
                aria-label="Close settings"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Profile Info */}
            <form onSubmit={handleNameSubmit} className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-foreground">
                  Display Name
                </label>
                {email && (
                  <span className="text-[11px] text-muted-foreground truncate max-w-[200px]">
                    {email}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  placeholder="Your name"
                  className="flex-1 h-9.5 rounded-xl border border-border bg-background px-3 text-xs sm:text-sm text-foreground focus:outline-none focus:border-foreground"
                />
                <button
                  type="submit"
                  disabled={!nameDraft.trim() || nameDraft.trim() === displayName}
                  className="h-9.5 px-3.5 rounded-xl bg-foreground text-background text-xs font-semibold disabled:opacity-40 cursor-pointer inline-flex items-center gap-1"
                >
                  {savedName ? <Check className="size-3.5" /> : null}
                  <span>{savedName ? "Saved" : "Save"}</span>
                </button>
              </div>
            </form>

            {/* Subscription Plan */}
            <div className="flex items-center justify-between rounded-2xl border border-border bg-background/60 px-3.5 py-2.5">
              <div>
                <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-[#10b981]" />
                  <span>{plan === "group" ? "Circle Group (5 Accounts)" : plan === "pro" ? "Media Graph Pro" : "Explorer Plan"}</span>
                </div>
                <div className="text-[11px] text-muted-foreground">
                  {plan === "pro"
                    ? "Unlimited circles, bridges & deep soundtracks"
                    : "Free tier · Upgrade anytime"}
                </div>
              </div>
              <Link
                href="/pricing"
                onClick={onClose}
                className="h-8 px-3 rounded-full border border-border bg-card hover:bg-secondary text-xs font-semibold text-foreground inline-flex items-center"
              >
                {plan === "pro" ? "Manage" : "Upgrade"}
              </Link>
            </div>

            {/* Preferred Formats */}
            <div>
              <label className="text-xs font-semibold text-foreground block mb-2">
                Feed Formats
              </label>
              <div className="flex items-center gap-2">
                {FORMAT_OPTIONS.map((fmt) => {
                  const active = config.preferredFormats.includes(fmt.id)
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => toggleFormat(fmt.id)}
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

            {/* Data Management */}
            <div className="flex items-center gap-2 pt-2 border-t border-border/70">
              <button
                type="button"
                onClick={() => {
                  onClearAllData()
                  onClose()
                }}
                className="flex-1 h-9 px-3 rounded-full border border-border bg-background hover:bg-destructive/10 hover:text-destructive text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="size-3.5" />
                <span>Clear Vault</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onRestoreDemoData()
                  onClose()
                }}
                className="flex-1 h-9 px-3 rounded-full border border-border bg-background hover:bg-secondary text-xs font-semibold text-foreground inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="size-3.5" />
                <span>Restore Seeds</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
