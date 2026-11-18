"use client"

import React, { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/hooks/useAuth"

export interface RequireAuthProps {
  children: React.ReactNode
  requireOnboarding?: boolean
}

export default function RequireAuth({
  children,
  requireOnboarding = true,
}: RequireAuthProps) {
  const router = useRouter()
  const { user, profile, loading } = useAuth()

  useEffect(() => {
    if (loading) return
    if (!user) {
      router.replace("/signin")
      return
    }
    if (requireOnboarding && profile && !profile.onboardingCompleted) {
      router.replace("/onboarding")
    }
  }, [loading, user, profile, requireOnboarding, router])

  if (loading || !user) {
    return (
      <div className="min-h-dvh w-full bg-background text-foreground flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="size-6 rounded-full border-2 border-foreground/20 border-t-foreground animate-spin" />
          <span className="text-xs font-medium text-muted-foreground tracking-wide">
            Checking session…
          </span>
        </div>
      </div>
    )
  }

  if (requireOnboarding && profile && !profile.onboardingCompleted) {
    return null
  }

  return <>{children}</>
}
