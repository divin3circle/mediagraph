import { doc, getDoc, setDoc, updateDoc } from "firebase/firestore"
import type { HybridRoutingMode, LibraryItem, MediaType } from "@media-graph/shared"
import { getFirebaseServices, type AuthSessionUser } from "./firebase"
import { readStorageJson, STORAGE_KEYS, writeStorageJson } from "./storage"

export type AccessStatus = "granted" | "pending"

export interface UserProfile {
  uid: string
  email: string | null
  displayName: string
  photoURL?: string | null
  bannerURL?: string | null
  bio?: string
  pinnedItemIds?: string[]
  accessStatus?: AccessStatus
  onboardingCompleted: boolean
  plan: "explorer" | "pro" | "group"
  connectedPlatforms: string[]
  preferredFormats: MediaType[]
  defaultRoutingMode: HybridRoutingMode
  autoplaySpheres: boolean
  createdAt: number
  updatedAt: number
}

const LOCAL_PROFILES_KEY = "mediagraph_user_profiles_v1"

function readLocalProfiles(): Record<string, UserProfile> {
  return readStorageJson<Record<string, UserProfile>>(LOCAL_PROFILES_KEY, {})
}

function writeLocalProfile(profile: UserProfile): void {
  const all = readLocalProfiles()
  all[profile.uid] = profile
  writeStorageJson(LOCAL_PROFILES_KEY, all)
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const { db } = getFirebaseServices()
  if (db) {
    try {
      const snap = await getDoc(doc(db, "users", uid))
      if (snap.exists()) {
        const data = snap.data() as UserProfile
        writeLocalProfile(data)
        return data
      }
    } catch {
      // Fall back to local cache if offline
    }
  }
  const local = readLocalProfiles()
  return local[uid] ?? null
}

export async function ensureUserProfile(user: AuthSessionUser): Promise<UserProfile> {
  const existing = await getUserProfile(user.uid)
  if (existing) return existing

  const now = Date.now()
  const fresh: UserProfile = {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL ?? null,
    onboardingCompleted: false,
    plan: "explorer",
    connectedPlatforms: [],
    preferredFormats: ["movie", "book", "music"],
    defaultRoutingMode: "prefer_on_device",
    autoplaySpheres: true,
    createdAt: now,
    updatedAt: now,
  }

  writeLocalProfile(fresh)
  const { db } = getFirebaseServices()
  if (db) {
    try {
      await setDoc(doc(db, "users", user.uid), fresh, { merge: true })
    } catch {
      // Offline cache retains fresh profile
    }
  }
  return fresh
}

export async function updateUserProfile(
  uid: string,
  patch: Partial<UserProfile>,
): Promise<UserProfile | null> {
  const existing = await getUserProfile(uid)
  if (!existing) return null
  const next: UserProfile = {
    ...existing,
    ...patch,
    updatedAt: Date.now(),
  }
  writeLocalProfile(next)
  const { db } = getFirebaseServices()
  if (db) {
    try {
      await updateDoc(doc(db, "users", uid), {
        ...patch,
        updatedAt: next.updatedAt,
      })
    } catch {
      // Fallback to setDoc merge if doc wasn't created yet
      try {
        await setDoc(doc(db, "users", uid), next, { merge: true })
      } catch {}
    }
  }
  return next
}

export async function completeUserOnboarding(
  uid: string,
  payload: {
    connectedPlatforms: string[]
    seedItems?: LibraryItem[]
  },
): Promise<UserProfile | null> {
  if (payload.seedItems && payload.seedItems.length > 0) {
    const existingLib = readStorageJson<LibraryItem[]>(STORAGE_KEYS.LIBRARY, [])
    const merged = [
      ...payload.seedItems.filter(
        (s) => !existingLib.some((e) => e.title.toLowerCase() === s.title.toLowerCase()),
      ),
      ...existingLib,
    ]
    writeStorageJson(STORAGE_KEYS.LIBRARY, merged)

    const { db } = getFirebaseServices()
    if (db) {
      await Promise.all(
        payload.seedItems.map((item) =>
          setDoc(doc(db, "users", uid, "library", item.id), item, { merge: true }).catch(() => {}),
        ),
      )
    }
  }

  return updateUserProfile(uid, {
    onboardingCompleted: true,
    connectedPlatforms: payload.connectedPlatforms,
  })
}
