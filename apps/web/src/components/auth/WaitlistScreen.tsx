"use client"

import React from "react"
import { Clock, LogOut, Mail } from "lucide-react"
import { useAuth } from "@/hooks/useAuth"
import Ribbon from "@/components/ui/ribbon"
import Image from "next/image"

export default function WaitlistScreen() {
  const { user, profile, signOut } = useAuth()
  const email = user?.email ?? profile?.email ?? ""

  return (
    <div className="min-h-dvh w-full bg-background text-foreground flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-[28px] border border-border bg-card p-8 text-center shadow-md">
        <div className="flex items-center justify-center w-full">
          <Image
            alt="Media Graph beta waitlist"
            src="/waitlist.png"
            width={1920}
            height={1077}
            className="w-full max-w-xs h-auto rounded-2xl"
            priority
          />
        </div>
        <h1 className="mt-5 text-xl font-semibold tracking-tight">
          You are on the list
        </h1>
        <p className="mt-2 text-[13px] text-muted-foreground leading-relaxed">
          Media Graph is in a closed beta state. Your spot is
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
