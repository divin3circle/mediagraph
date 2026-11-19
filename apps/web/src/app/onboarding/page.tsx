"use client"

import React, { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/hooks/useAuth"
import Ribbon from "@/components/ui/ribbon"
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
        <Ribbon size={32} />
      </div>
    )
  }

  return <OnboardingFlow />
}
