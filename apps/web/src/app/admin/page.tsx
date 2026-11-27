"use client"

import React, { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  ArrowLeft,
  Check,
  Clock,
  DoorOpen,
  Lock,
  MailPlus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react"
import { arrayRemove, arrayUnion, collection, doc, getDocs, orderBy, query, updateDoc } from "firebase/firestore"
import { useAuth } from "@/hooks/useAuth"
import { useToast } from "@/components/ui/ToastProvider"
import { getAccessConfig, type AccessConfig } from "@/lib/accessGate"
import { getFirebaseServices } from "@/lib/firebase"
import Ribbon from "@/components/ui/ribbon"
import EmptyState from "@/components/ui/EmptyState"

const ADMIN_EMAIL = (process.env.NEXT_PUBLIC_ADMIN_EMAIL ?? "").toLowerCase()

function errorReason(err: unknown): string {
  const msg = err instanceof Error ? err.message : ""
  if (msg.toLowerCase().includes("permission")) {
    return "Permission denied - sign in with the admin account"
  }
  return msg || "Unknown error"
}

export interface WaitlistEntry {
  email: string
  displayName: string
  createdAt: number
  admittedAt?: number
}

export default function AdminPage() {
  const router = useRouter()
  const { user, loading: authLoading, access } = useAuth()
  const { showToast } = useToast()
  const [config, setConfig] = useState<AccessConfig | null>(null)
  const [entries, setEntries] = useState<WaitlistEntry[]>([])
  const [busy, setBusy] = useState<string | null>(null)
  const [emailDraft, setEmailDraft] = useState("")

  const isAdmin = useMemo(() => {
    const email = (user?.email ?? "").toLowerCase()
    return Boolean(email) && (config?.adminEmails.includes(email) ?? false)
  }, [user?.email, config?.adminEmails])

  const load = useCallback(async () => {
    const cfg = await getAccessConfig()
    setConfig(cfg)
    const { db } = getFirebaseServices()
    if (!db) return
    try {
      const snaps = await getDocs(query(collection(db, "waitlist"), orderBy("createdAt", "desc")))
      setEntries(
        snaps.docs.map((d) => {
          const data = d.data() as Omit<WaitlistEntry, "email">
          return { email: d.id, ...data }
        }),
      )
    } catch (err) {
      setEntries([])
    }
  }, [])

  useEffect(() => {
    if (authLoading || access === "loading") return
    if (!user) {
      router.replace("/signin")
      return
    }
    void load()
  }, [authLoading, access, user, router, load])

  const admit = async (email: string) => {
    const { db } = getFirebaseServices()
    if (!db || !config) return
    setBusy(`admit-${email}`)
    try {
      await updateDoc(doc(db, "config", "access"), {
        allowedEmails: arrayUnion(email.toLowerCase()),
      })
      await updateDoc(doc(db, "waitlist", email.toLowerCase()), { admittedAt: Date.now() })
      showToast({ title: `Admitted ${email}` })
      await load()
    } catch (err) {
      showToast({ title: `Could not admit: ${errorReason(err)}`, variant: "destructive" })
    } finally {
      setBusy(null)
    }
  }

  const addEmails = async (e: React.FormEvent) => {
    e.preventDefault()
    const { db } = getFirebaseServices()
    if (!db || !config) return

    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    const incoming = Array.from(
      new Set(
        emailDraft
          .split(/[\s,;]+/)
          .map((s) => s.trim().toLowerCase())
          .filter((s) => valid.test(s)),
      ),
    )
    if (incoming.length === 0) {
      showToast({ title: "Enter at least one valid email", variant: "destructive" })
      return
    }

    const fresh = incoming.filter((email) => !config.allowedEmails.includes(email))
    if (fresh.length === 0) {
      showToast({ title: "Those emails are already on the allowlist" })
      setEmailDraft("")
      return
    }

    setBusy("addEmails")
    try {
      await updateDoc(doc(db, "config", "access"), {
        allowedEmails: arrayUnion(...fresh),
      })
      showToast({
        title: `Added ${fresh.length} ${fresh.length === 1 ? "email" : "emails"} to the allowlist`,
      })
      setEmailDraft("")
      await load()
    } catch (err) {
      showToast({ title: `Could not add emails: ${errorReason(err)}`, variant: "destructive" })
    } finally {
      setBusy(null)
    }
  }

  const revoke = async (email: string) => {
    const { db } = getFirebaseServices()
    if (!db || !config) return
    setBusy(`revoke-${email}`)
    try {
      await updateDoc(doc(db, "config", "access"), {
        allowedEmails: arrayRemove(email.toLowerCase()),
      })
      showToast({ title: `Removed ${email} from the allowlist` })
      await load()
    } catch (err) {
      showToast({ title: `Could not remove: ${errorReason(err)}`, variant: "destructive" })
    } finally {
      setBusy(null)
    }
  }

  const setOpenSignups = async (open: boolean) => {
    const { db } = getFirebaseServices()
    if (!db || !config) return
    setBusy("openSignups")
    try {
      await updateDoc(doc(db, "config", "access"), { openSignups: open })
      showToast({
        title: open ? "Signups are now open to everyone" : "Signups are invite-only again",
      })
      await load()
    } catch (err) {
      showToast({ title: `Could not change access mode: ${errorReason(err)}`, variant: "destructive" })
    } finally {
      setBusy(null)
    }
  }

  if (authLoading || access === "loading" || !user || !config) {
    return (
      <div className="min-h-dvh w-full bg-background flex items-center justify-center">
        <Ribbon size={28} />
      </div>
    )
  }

  if (!isAdmin) {
    return (
      <div className="min-h-dvh w-full bg-background text-foreground flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-[28px] border border-border bg-card p-8 text-center shadow-md">
          <div className="mx-auto size-12 rounded-2xl bg-destructive/10 border border-destructive/30 flex items-center justify-center">
            <Lock className="size-5 text-destructive" />
          </div>
          <h1 className="mt-5 text-xl font-semibold tracking-tight">Restricted area</h1>
          <p className="mt-2 text-[13px] text-muted-foreground leading-relaxed">
            {ADMIN_EMAIL
              ? `This panel requires the admin account (${ADMIN_EMAIL}). Sign in with it to continue.`
              : "This panel requires the admin account. Sign in with it to continue."}
          </p>
          <Link
            href="/signin"
            className="mt-6 inline-flex h-9 px-4 rounded-full bg-foreground text-background text-xs font-semibold items-center justify-center hover:opacity-90 transition-opacity"
          >
            Sign In
          </Link>
        </div>
      </div>
    )
  }

  const admittedSet = new Set(config.allowedEmails)

  return (
    <div className="min-h-dvh w-full bg-background text-foreground">
      <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-6">
        <div className="flex items-center justify-between gap-2 mb-6">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-border bg-card text-xs font-semibold hover:bg-secondary transition-colors"
          >
            <ArrowLeft className="size-3.5" />
            <span>Dashboard</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <ShieldCheck className="size-3.5 text-[#10b981]" />
            Beta Admin
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-5">
          <div className="rounded-2xl border border-border bg-card px-3 py-3 text-center">
            <div className="text-lg font-bold leading-none">{entries.length}</div>
            <div className="text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground mt-1">
              Waitlisted
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-card px-3 py-3 text-center">
            <div className="text-lg font-bold leading-none">{config.allowedEmails.length}</div>
            <div className="text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground mt-1">
              Admitted
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-card px-3 py-3 text-center">
            <div className="text-lg font-bold leading-none flex items-center justify-center gap-1">
              {config.openSignups ? (
                <DoorOpen className="size-4 text-[#10b981]" />
              ) : (
                <Lock className="size-4" />
              )}
            </div>
            <div className="text-[9.5px] font-semibold uppercase tracking-wider text-muted-foreground mt-1">
              {config.openSignups ? "Open beta" : "Invite-only"}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 mb-5">
          <div>
            <div className="text-xs font-semibold">Open signups</div>
            <div className="text-[10.5px] text-muted-foreground mt-0.5">
              Let anyone in (use for demos and judging)
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={config.openSignups}
            disabled={busy !== null}
            onClick={() => void setOpenSignups(!config.openSignups)}
            className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
              config.openSignups ? "bg-[#10b981]" : "bg-border"
            }`}
          >
            <span
              className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${
                config.openSignups ? "left-[22px]" : "left-0.5"
              }`}
            />
          </button>
        </div>

        <h2 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
          <Clock className="size-3.5 text-muted-foreground" />
          Waitlist
        </h2>
        {entries.length === 0 ? (
          <div className="rounded-[22px] border border-border bg-card">
            <EmptyState
              icon={<Users className="size-5" />}
              title="No one on the waitlist yet"
              description="Signups that are not on the allowlist appear here automatically."
            />
          </div>
        ) : (
          <div className="flex flex-col gap-2 mb-6">
            {entries.map((entry) => {
              const admitted = admittedSet.has(entry.email)
              return (
                <div
                  key={entry.email}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">
                      {entry.displayName || entry.email}
                    </div>
                    <div className="text-[10.5px] text-muted-foreground truncate mt-0.5">
                      {entry.email} ·{" "}
                      {entry.createdAt
                        ? new Date(entry.createdAt).toLocaleDateString()
                        : "unknown date"}
                    </div>
                  </div>
                  {admitted ? (
                    <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#10b981]/10 border border-[#10b981]/40 text-[#10b981] text-[10px] font-bold uppercase tracking-wider">
                      <Check className="size-3" />
                      Admitted
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void admit(entry.email)}
                      className="shrink-0 h-8 px-3 rounded-full bg-foreground text-background text-[11px] font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
                    >
                      {busy === `admit-${entry.email}` ? (
                        <Ribbon size={11} />
                      ) : (
                        <UserPlus className="size-3" />
                      )}
                      Admit
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )}

        <h2 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
          <ShieldCheck className="size-3.5 text-muted-foreground" />
          Allowlist
        </h2>
        <form
          onSubmit={(e) => void addEmails(e)}
          className="flex items-center gap-2 rounded-2xl border border-border bg-card px-3 py-2 mb-3"
        >
          <MailPlus className="size-4 text-muted-foreground shrink-0" />
          <input
            type="text"
            value={emailDraft}
            onChange={(e) => setEmailDraft(e.target.value)}
            placeholder="Add emails - comma or space separated"
            className="flex-1 min-w-0 bg-transparent text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
          />
          <button
            type="submit"
            disabled={busy !== null || !emailDraft.trim()}
            className="shrink-0 h-8 px-3 rounded-full bg-foreground text-background text-[11px] font-semibold inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
          >
            {busy === "addEmails" ? <Ribbon size={11} /> : <UserPlus className="size-3" />}
            Add
          </button>
        </form>
        {config.allowedEmails.length === 0 ? (
          <div className="rounded-[22px] border border-border bg-card">
            <EmptyState
              icon={<Lock className="size-5" />}
              title="Allowlist is empty"
              description="Admit people from the waitlist above, or add emails in the Firebase console."
            />
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {config.allowedEmails.map((email) => (
              <span
                key={email}
                className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1.5 rounded-full border border-border bg-card text-[11px] font-medium"
              >
                {email}
                <button
                  type="button"
                  aria-label={`Remove ${email}`}
                  disabled={busy !== null}
                  onClick={() => void revoke(email)}
                  className="size-4.5 rounded-full hover:bg-destructive/10 hover:text-destructive flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
                >
                  {busy === `revoke-${email}` ? <Ribbon size={10} /> : <X className="size-3" />}
                </button>
              </span>
            ))}
          </div>
        )}

        <p className="text-[10.5px] text-muted-foreground mt-6 leading-relaxed flex items-start gap-1.5">
          <Trash2 className="size-3 mt-0.5 shrink-0" />
          Removing an email revokes access on that account's next login. Admin accounts are managed
          in the Firebase console.
        </p>
      </div>
    </div>
  )
}
