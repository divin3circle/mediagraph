import { doc, getDoc, setDoc, type Firestore } from "firebase/firestore"
import { getFirebaseServices } from "./firebase"
import { updateUserProfile, type AccessStatus, type UserProfile } from "./userProfile"

export interface AccessConfig {
  /** When true, every signed-in account gets in (e.g. during a demo or judging). */
  openSignups: boolean
  /** Lowercased emails admitted while openSignups is false. */
  allowedEmails: string[]
  /** Lowercased emails with admin rights (waitlist panel, access config). */
  adminEmails: string[]
}

const CONFIG_PATH = "config/access"
const CLOSED_DEFAULT: AccessConfig = {
  openSignups: false,
  allowedEmails: [],
  adminEmails: [],
}

export async function getAccessConfig(db?: Firestore | null): Promise<AccessConfig> {
  const database = db ?? getFirebaseServices().db
  if (!database) return { openSignups: true, allowedEmails: [], adminEmails: [] }
  try {
    const snap = await getDoc(doc(database, CONFIG_PATH))
    if (!snap.exists()) return CLOSED_DEFAULT
    const data = snap.data()
    const toLowerList = (v: unknown): string[] =>
      Array.isArray(v) ? v.map((e: unknown) => String(e).toLowerCase()) : []
    return {
      openSignups: data.openSignups === true,
      allowedEmails: toLowerList(data.allowedEmails),
      adminEmails: toLowerList(data.adminEmails),
    }
  } catch {
    return CLOSED_DEFAULT
  }
}

export function isEmailAllowed(config: AccessConfig, email: string | null | undefined): boolean {
  if (config.openSignups) return true
  const normalized = (email ?? "").toLowerCase()
  return (
    normalized.length > 0 &&
    (config.allowedEmails.includes(normalized) || config.adminEmails.includes(normalized))
  )
}

async function joinWaitlistIfNew(email: string, displayName: string): Promise<void> {
  const { db } = getFirebaseServices()
  if (!db) return
  const ref = doc(db, "waitlist", email.toLowerCase())
  try {
    const existing = await getDoc(ref)
    if (existing.exists()) return
    await setDoc(ref, {
      email: email.toLowerCase(),
      displayName,
      createdAt: Date.now(),
    })
  } catch {
    // Waitlist write is best-effort; the UI gate does not depend on it
  }
}

/**
 * Evaluates whether an account may use the app and persists the verdict on
 * the profile. Unknown signups become "pending" (waitlist screen) and are
 * queued in the waitlist collection for the owner to promote later.
 * Existing accounts are re-evaluated on every login, so promoting an email
 * in the allowlist doc is enough to let someone in - no manual profile edits.
 * Admin emails are always granted and flagged so the UI can surface /admin.
 */
export async function resolveAccess(
  uid: string,
  email: string | null | undefined,
  profile: UserProfile,
): Promise<{ status: AccessStatus; isAdmin: boolean }> {
  const { db } = getFirebaseServices()
  if (!db) return { status: "granted", isAdmin: false }

  const config = await getAccessConfig(db)
  const isAdminUser = (email ?? "").toLowerCase().length > 0
    && config.adminEmails.includes((email ?? "").toLowerCase())
  const status: AccessStatus = isEmailAllowed(config, email) ? "granted" : "pending"

  if (profile.accessStatus !== status) {
    await updateUserProfile(uid, { accessStatus: status })
  }
  if (status === "pending" && email) {
    await joinWaitlistIfNew(email, profile.displayName)
  }
  return { status, isAdmin: isAdminUser }
}
