"use client"

import React, { useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Compass, X } from "lucide-react"
import type { LibraryItem, MediaType } from "@media-graph/shared"

export interface BridgeSourceModalProps {
  open: boolean
  onClose: () => void
  library: LibraryItem[]
  activeSourceId: string
  onSelectSource: (item: LibraryItem) => void
  onCreateCustomSource: (title: string, mediaType: MediaType) => void
}

export default function BridgeSourceModal({
  open,
  onClose,
  library,
  activeSourceId,
  onSelectSource,
  onCreateCustomSource,
}: BridgeSourceModalProps) {
  const [customTitle, setCustomTitle] = useState("")
  const [customFormat, setCustomFormat] = useState<MediaType>("movie")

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
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[28px] border border-border bg-card p-5 sm:p-6 shadow-2xl max-h-[82dvh] flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Compass className="size-4 text-foreground" />
                <h3 className="text-base font-semibold text-foreground">
                  Choose Bridge Anchor
                </h3>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="size-8 rounded-full hover:bg-secondary flex items-center justify-center text-muted-foreground cursor-pointer"
                aria-label="Close modal"
              >
                <X className="size-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!customTitle.trim()) return
                onCreateCustomSource(customTitle.trim(), customFormat)
                setCustomTitle("")
                onClose()
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Or type any movie, book, or album..."
                className="flex-1 h-9.5 rounded-xl border border-border bg-background px-3 text-xs sm:text-sm text-foreground focus:outline-none focus:border-foreground"
              />
              <select
                value={customFormat}
                onChange={(e) => setCustomFormat(e.target.value as MediaType)}
                className="h-9.5 rounded-xl border border-border bg-background px-2.5 text-xs font-medium text-foreground"
              >
                <option value="movie">Movie</option>
                <option value="book">Book</option>
                <option value="music">Music</option>
              </select>
              <button
                type="submit"
                disabled={!customTitle.trim()}
                className="h-9.5 px-3.5 rounded-xl bg-foreground text-background text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                Bridge
              </button>
            </form>

            <div className="overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 pr-1">
              {library.map((item) => {
                const selected = item.id === activeSourceId
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectSource(item)
                      onClose()
                    }}
                    className={`flex items-center gap-2.5 p-2 rounded-2xl border text-left transition-colors cursor-pointer ${
                      selected
                        ? "bg-foreground text-background border-foreground"
                        : "bg-background hover:bg-secondary border-border text-foreground"
                    }`}
                  >
                    <img
                      src={item.coverUrl}
                      alt={item.title}
                      className="size-10 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{item.title}</div>
                      <div
                        className={`text-[10px] uppercase tracking-wider ${
                          selected ? "opacity-75" : "text-muted-foreground"
                        }`}
                      >
                        {item.mediaType} · {item.creator}
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
