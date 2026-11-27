"use client"

import React from "react"
import { Clock, LogOut, Mail, Sparkles } from "lucide-react"
import { useAuth } from "@/hooks/useAuth"
import Ribbon from "@/components/ui/ribbon"

export default function WaitlistScreen() {
  const { user, profile, signOut } = useAuth()
  const email = user?.email ?? profile?.email ?? ""

  return (
    <div className="min-h-dvh w-full bg-background text-foreground flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-[28px] border border-border bg-card p-8 text-center shadow-md">
        <div className="mx-auto size-12 rounded-2xl bg-[#10b981]/10 border border-[#10b981]/30 flex items-center justify-center">
          <Sparkles className="size-5 text-[#10b981]" />
        </div>

        <h1 className="mt-5 text-xl font-semibold tracking-tight">
          You are on the list
        </h1>
        <p className="mt-2 text-[13px] text-muted-foreground leading-relaxed">
          Media Graph is in a closed friends-and-family beta. Your spot is
          saved and access opens as invites go out - no action needed.
        </p>

        {email && (
          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-border bg-background px-3.5 py-1.5 text-[11.5px] font-medium text-muted-foreground">
            <Mail className="size-3.5" />
            <span>{email}</span>
          </div>
        )}

        <div className="mt-4 flex items-center justify-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-muted-foreground">
          <Clock className="size-3" />
          <span>Waitlist position is first-come, first-served</span>
        </div>

        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-6 h-9 px-4 rounded-full border border-border bg-background hover:bg-secondary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <LogOut className="size-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
      <div className="fixed bottom-6 inset-x-0 flex justify-center pointer-events-none">
        <Ribbon size={18} />
      </div>
    </div>
  )
}
