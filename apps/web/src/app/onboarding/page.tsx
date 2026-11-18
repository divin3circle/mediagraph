"use client"

import React, { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/hooks/useAuth"
import OnboardingFlow from "@/components/onboarding/OnboardingFlow"

export default function OnboardingPage() {
  const router = useRouter()
  const { user, profile, loading } = useAuth()

  useEffect(() => {
    if (loading) return
    if (!user) {
      router.replace("/signin")
      return
    }
    if (profile?.onboardingCompleted) {
      router.replace("/dashboard")
    }
  }, [loading, user, profile, router])

  if (loading || !user || profile?.onboardingCompleted) {
    return (
      <div className="min-h-dvh w-full bg-background text-foreground flex items-center justify-center">
        <div className="size-6 rounded-full border-2 border-foreground/20 border-t-foreground animate-spin" />
      </div>
    )
  }

  return <OnboardingFlow />
}
