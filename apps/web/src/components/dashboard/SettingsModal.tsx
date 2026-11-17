"use client"

import React from "react"
import { AnimatePresence, motion } from "framer-motion"
import { RotateCcw, SlidersHorizontal, Trash2, X } from "lucide-react"
import type { HybridRoutingMode, MediaType } from "@media-graph/shared"
import type { AppConfig } from "@/lib/storage"

export interface SettingsModalProps {
  open: boolean
  onClose: () => void
  config: AppConfig
  onUpdateConfig: (patch: Partial<AppConfig>) => void
  onClearAllData: () => void
  onRestoreDemoData: () => void
}

const ROUTING_OPTIONS: Array<{ id: HybridRoutingMode; label: string; hint: string }> = [
  {
    id: "prefer_on_device",
    label: "On-Device First",
    hint: "Fast local scoring with cloud fallback",
  },
  {
    id: "prefer_cloud",
    label: "Cloud Reasoning",
    hint: "Deeper narrative & multi-user synthesis",
  },
]

const FORMAT_OPTIONS: Array<{ id: MediaType; label: string }> = [
  { id: "movie", label: "Movies" },
  { id: "book", label: "Books" },
  { id: "music", label: "Music" },
]

export default function SettingsModal({
  open,
  onClose,
  config,
  onUpdateConfig,
  onClearAllData,
  onRestoreDemoData,
}: SettingsModalProps) {
  const toggleFormat = (fmt: MediaType) => {
    const exists = config.preferredFormats.includes(fmt)
    if (exists && config.preferredFormats.length === 1) return
    const next = exists
      ? config.preferredFormats.filter((f) => f !== fmt)
      : [...config.preferredFormats, fmt]
    onUpdateConfig({ preferredFormats: next })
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
                <h3 className="text-base font-semibold text-foreground">Workspace Settings</h3>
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

            {/* AI Routing Preference */}
            <div>
              <label className="text-xs font-semibold text-foreground block mb-2">
                Default Synthesis Mode
              </label>
              <div className="flex flex-col gap-1.5">
                {ROUTING_OPTIONS.map((opt) => {
                  const active = config.defaultRoutingMode === opt.id
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onUpdateConfig({ defaultRoutingMode: opt.id })}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl border text-left transition-colors cursor-pointer ${
                        active
                          ? "bg-foreground text-background border-foreground"
                          : "bg-background text-foreground border-border hover:bg-secondary"
                      }`}
                    >
                      <div>
                        <div className="text-xs font-semibold">{opt.label}</div>
                        <div
                          className={`text-[11px] ${
                            active ? "opacity-80" : "text-muted-foreground"
                          }`}
                        >
                          {opt.hint}
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Preferred Formats */}
            <div>
              <label className="text-xs font-semibold text-foreground block mb-2">
                Active Media Formats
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

            {/* Sphere Autoplay Toggle */}
            <div className="flex items-center justify-between gap-3 py-2 border-y border-border/70">
              <div>
                <div className="text-xs font-semibold text-foreground">
                  Auto-Rotate Soundtrack Sphere
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Gently steps through matched tracks when idle
                </div>
              </div>
              <button
                type="button"
                onClick={() => onUpdateConfig({ autoplaySpheres: !config.autoplaySpheres })}
                className={`h-7 w-12 rounded-full p-1 transition-colors cursor-pointer ${
                  config.autoplaySpheres ? "bg-[#10b981]" : "bg-secondary border border-border"
                }`}
                aria-label="Toggle sphere autoplay"
              >
                <span
                  className={`block size-5 rounded-full bg-white shadow transition-transform ${
                    config.autoplaySpheres ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {/* Data Management (Empty State / Reset) */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearAllData()
                  onClose()
                }}
                className="flex-1 h-9 px-3 rounded-full border border-border bg-background hover:bg-destructive/10 hover:text-destructive text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Trash2 className="size-3.5" />
                <span>Clear Local Vault</span>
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
