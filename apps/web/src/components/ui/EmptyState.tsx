"use client"

import React from "react"
import Ribbon from "@/components/ui/ribbon"

export interface EmptyStateProps {
  icon: React.ReactNode
  title: string
  description: string
  loading?: boolean
  loadingLabel?: string
  actionLabel?: string
  onAction?: () => void
  secondaryLabel?: string
  onSecondaryAction?: () => void
  className?: string
}

export default function EmptyState({
  icon,
  title,
  description,
  loading = false,
  loadingLabel = "Loading…",
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
  className = "",
}: EmptyStateProps) {
  if (loading) {
    return (
      <div
        className={`w-full rounded-[26px] border border-border/50 bg-card/45 backdrop-blur-md p-8 flex flex-col items-center justify-center text-center gap-3 ${className}`}
      >
        <Ribbon size={28} />
        <span className="text-xs font-medium text-muted-foreground tracking-wide">
          {loadingLabel}
        </span>
      </div>
    )
  }

  return (
    <div
      className={`w-full rounded-[26px] border border-dashed border-border bg-card/60 backdrop-blur-md p-8 sm:p-10 flex flex-col items-center justify-center text-center ${className}`}
    >
      <div className="size-12 rounded-2xl bg-secondary border border-border flex items-center justify-center text-muted-foreground mb-3.5">
        {icon}
      </div>
      <h3 className="text-base sm:text-lg font-semibold text-foreground">{title}</h3>
      <p className="text-xs sm:text-sm text-muted-foreground max-w-md mt-1.5 leading-relaxed">
        {description}
      </p>
      {(actionLabel || secondaryLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-2.5 mt-5">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="h-9 px-4 rounded-full bg-foreground text-background text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              {actionLabel}
            </button>
          )}
          {secondaryLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="h-9 px-4 rounded-full border border-border bg-background hover:bg-secondary text-xs font-semibold text-foreground transition-colors cursor-pointer"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
