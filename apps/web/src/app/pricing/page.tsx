"use client"

import React, { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowLeft, Check, RotateCw, Sparkles } from "lucide-react"
import { useThemeMode } from "@/hooks/useThemeMode"
import { useAuth } from "@/hooks/useAuth"
import { updateUserProfile } from "@/lib/userProfile"
import FlipCard from "@/components/ui/FlipCard"
import GradualBlur from "@/components/ui/GradualBlur"
import FuzzyCritterFooter from "@/components/ui/fuzzy-critter-footer"

const PLANS: Array<{
  id: "explorer" | "pro"
  name: string
  price: string
  period: string
  badge: string
  image: string
  description: string
  features: string[]
  highlighted: boolean
}> = [
  {
    id: "explorer",
    name: "Explorer",
    price: "$0",
    period: "forever",
    badge: "Free Tier",
    image: "/gateway/slide-1.jpg",
    description: "Core taste mapping across Movies, Books, and Music.",
    features: [
      "On-device quick taste capture & tagging",
      "Personal Vault with Watchlist & Reading List",
      "Up to 2 active Social Circles",
      "Daily For You cross-media picks",
    ],
    highlighted: false,
  },
  {
    id: "pro",
    name: "Media Graph Pro",
    price: "$9",
    period: "/ month",
    badge: "Popular",
    image: "/gateway/slide-2.webp",
    description: "Unlimited deep narrative synthesis, adaptive soundtracks, and group rooms.",
    features: [
      "Deep Arc chapter-by-chapter book & film soundtracks",
      "Unlimited Social Circles & shared group playlists",
      "Chain-hop Vibe Bridges across all 3 formats",
      "Priority cloud synthesis & Spotify/Apple export",
    ],
    highlighted: true,
  },
]

export default function PricingPage() {
  const router = useRouter()
  const { isDark } = useThemeMode()
  const { user, profile, refreshProfile } = useAuth()
  const [updatingPlan, setUpdatingPlan] = useState<"explorer" | "pro" | null>(null)
  const [statusMessage, setStatusMessage] = useState<string | null>(null)

  const activePlan = profile?.plan ?? "explorer"

  const handleSelectPlan = async (planId: "explorer" | "pro") => {
    if (!user) {
      router.push("/signin")
      return
    }
    if (planId === activePlan) {
      router.push("/dashboard")
      return
    }
    setUpdatingPlan(planId)
    try {
      await updateUserProfile(user.uid, { plan: planId })
      await refreshProfile()
      setStatusMessage(
        planId === "pro"
          ? "Upgraded to Media Graph Pro!"
          : "Switched to Explorer plan.",
      )
    } finally {
      setUpdatingPlan(null)
    }
  }

  return (
    <main
      className={`min-h-dvh w-full bg-background text-foreground flex flex-col justify-between ${
        isDark ? "dark" : ""
      }`}
    >
      <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:py-10 flex-1 flex flex-col">
        <div className="flex items-center justify-between">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="size-4" />
            <span>Back to Dashboard</span>
          </Link>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-card border border-border text-xs font-semibold">
            <Sparkles className="size-3.5 text-[#10b981]" />
            <span>Plans &amp; Pricing</span>
          </span>
        </div>

        <div className="flex-1 flex flex-col items-center justify-center py-8 gap-8">
          <div className="text-center max-w-xl mx-auto">
            <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">
              One taste graph, built for deep discovery
            </h1>
            <p className="text-sm text-muted-foreground mt-2">
              Click or drag either card to flip and inspect everything included in each plan.
            </p>
            {statusMessage && (
              <div className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#10b981]/15 text-[#10b981] text-xs font-semibold">
                <Check className="size-3.5" />
                <span>{statusMessage}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-8 w-full">
            {PLANS.map((plan) => {
              const isCurrent = activePlan === plan.id
              const ctaLabel =
                updatingPlan === plan.id
                  ? "Updating…"
                  : isCurrent
                    ? "Current Plan"
                    : plan.id === "pro"
                      ? "Upgrade to Pro"
                      : "Switch to Explorer"

              return (
                <FlipCard
                  key={plan.name}
                  width={340}
                  height={450}
                  radius={26}
                  background={isDark ? "#18181b" : "#ffffff"}
                  color={isDark ? "#f4f4f5" : "#18181b"}
                  shadowOpacity={isDark ? 0.55 : 0.22}
                  ariaLabel={`${plan.name} plan card`}
                  front={
                    <div className="relative w-full h-full overflow-hidden">
                      <img
                        src={plan.image}
                        alt={plan.name}
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                      <GradualBlur
                        position="bottom"
                        height="14rem"
                        strength={2.6}
                        layers={8}
                        curve="bezier"
                        tint="rgba(10, 10, 14, 0.9)"
                        zIndex={2}
                      />

                      <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-10">
                        <span
                          className={`px-3 py-1 rounded-full text-[10.5px] font-bold uppercase tracking-wider backdrop-blur-md border ${
                            isCurrent || plan.highlighted
                              ? "bg-[#10b981] text-white border-[#10b981]"
                              : "bg-black/55 text-white border-white/15"
                          }`}
                        >
                          {isCurrent ? "Active Plan" : plan.badge}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/45 text-white/90 text-[10.5px] font-medium backdrop-blur-md border border-white/15">
                          <RotateCw className="size-3" />
                          <span>Flip</span>
                        </span>
                      </div>

                      <div className="absolute inset-x-5 bottom-5 z-10 text-white">
                        <h2 className="text-2xl font-semibold tracking-tight">{plan.name}</h2>
                        <div className="flex items-baseline gap-1.5 mt-1">
                          <span className="text-3xl font-semibold tracking-tight">
                            {plan.price}
                          </span>
                          <span className="text-xs text-white/75">{plan.period}</span>
                        </div>
                        <p className="text-xs text-white/80 mt-2 leading-relaxed">
                          {plan.description}
                        </p>
                      </div>
                    </div>
                  }
                  back={
                    <div className="w-full h-full p-6 sm:p-7 flex flex-col justify-between border border-border rounded-[26px]">
                      <div>
                        <div className="flex items-center justify-between">
                          <h2 className="text-lg font-semibold">{plan.name}</h2>
                          <span className="text-xs font-semibold text-muted-foreground">
                            {plan.price} {plan.period}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1.5">
                          {plan.description}
                        </p>

                        <ul className="mt-6 flex flex-col gap-3">
                          {plan.features.map((feat) => (
                            <li key={feat} className="flex items-start gap-2.5 text-xs sm:text-sm">
                              <Check className="size-4 text-[#10b981] shrink-0 mt-0.5" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div
                        onPointerDown={(e) => e.stopPropagation()}
                        className="pt-4 border-t border-border/70 flex flex-col gap-2"
                      >
                        <button
                          type="button"
                          disabled={updatingPlan !== null}
                          onClick={() => void handleSelectPlan(plan.id)}
                          className={`h-10 rounded-full text-xs font-semibold flex items-center justify-center transition-opacity cursor-pointer disabled:opacity-50 ${
                            plan.highlighted && !isCurrent
                              ? "bg-foreground text-background hover:opacity-90"
                              : "border border-border bg-background hover:bg-secondary text-foreground"
                          }`}
                        >
                          {ctaLabel}
                        </button>
                        <div className="text-[10.5px] text-center text-muted-foreground">
                          Tap card background to flip back
                        </div>
                      </div>
                    </div>
                  }
                />
              )
            })}
          </div>
        </div>
      </div>

      <FuzzyCritterFooter
        wordmark="Media Graph"
        name="Media Graph"
        tagline="One taste graph, built for deep discovery across movies, books, and music."
        columns={[
          {
            title: "Plans & Pricing",
            links: [
              { label: "Explorer (Free)", href: "/pricing" },
              { label: "Media Graph Pro", href: "/pricing" },
              { label: "Dashboard", href: "/dashboard" },
            ],
          },
          {
            title: "Taste Features",
            links: [
              { label: "Deep Arc Soundtracks", href: "/dashboard" },
              { label: "Social Circles Consensus", href: "/dashboard" },
              { label: "Cross-Medium Vibe Bridges", href: "/dashboard" },
            ],
          },
          {
            title: "Account",
            links: [
              { label: "Sign In", href: "/signin" },
              { label: "Create Account", href: "/signup" },
              { label: "Contact Us", href: "mailto:hello@mediagraph.app" },
            ],
          },
        ]}
        legal={[
          { label: "Privacy", href: "#" },
          { label: "Terms", href: "#" },
          { label: "Contact", href: "mailto:hello@mediagraph.app" },
        ]}
        copyright="© 2026 Media Graph. All rights reserved."
      />
    </main>
  )
}
