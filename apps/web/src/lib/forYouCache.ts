import { doc, getDoc, setDoc } from "firebase/firestore"
import type { ForYouRecommendation } from "@/mock/forYouData"
import { getFirebaseServices } from "./firebase"
import { readStorageJson, writeStorageJson } from "./storage"

export type ForYouSource =
  | "cloud-gemini"
  | "on-device-nano"
  | "local-graph"
  | "fallback"

export interface ForYouCacheBundle {
  uid: string
  seedHash: string
  items: ForYouRecommendation[]
  source: ForYouSource
  generatedAt: number
}

export interface ForYouHistoryEntry {
  title: string
  creator: string
  mediaType: "movie" | "book" | "music"
  canonicalId?: string
  matchReason?: string
  generatedAt: number
}

export interface ForYouEngagementState {
  likedIds: string[]
  bookmarkedIds: string[]
  savedListIds: string[]
  commentsByItem: Record<string, string[]>
}

const LOCAL_FOR_YOU_KEY = "mediagraph_for_you_v1"
const LOCAL_HISTORY_KEY = "mediagraph_for_you_history_v1"
const LOCAL_ENGAGEMENT_KEY = "mediagraph_for_you_engagement_v1"
const MAX_HISTORY_ENTRIES = 120
const FOR_YOU_TTL_MS = 24 * 60 * 60 * 1000

export function computeSeedHash(
  seeds: Array<{ title: string; mediaType: string }>,
  connectedPlatforms: string[] = [],
): string {
  const seedKey = seeds
    .map((s) => `${s.mediaType}:${s.title.toLowerCase().trim()}`)
    .sort()
    .join("|")
  const platKey = [...connectedPlatforms].sort().join(",")
  return `${seedKey}::${platKey}`
}

function readLocalBundles(): Record<string, ForYouCacheBundle> {
  return readStorageJson<Record<string, ForYouCacheBundle>>(LOCAL_FOR_YOU_KEY, {})
}

function readLocalHistory(): Record<string, ForYouHistoryEntry[]> {
  return readStorageJson<Record<string, ForYouHistoryEntry[]>>(LOCAL_HISTORY_KEY, {})
}

function isFreshBundle(bundle: ForYouCacheBundle, ttlMs: number): boolean {
  return (
    bundle.items.length > 0 &&
    Date.now() - (bundle.generatedAt ?? 0) <= ttlMs
  )
}

export async function getCachedForYou(
  uid: string,
  seedHash: string,
  ttlMs: number = FOR_YOU_TTL_MS,
): Promise<ForYouCacheBundle | null> {
  const matchesSeed = (bundle: ForYouCacheBundle) =>
    !seedHash || bundle.seedHash === seedHash

  const { db } = getFirebaseServices()
  if (db && uid !== "guest") {
    try {
      const snap = await getDoc(doc(db, "users", uid, "workspace", "for_you"))
      if (snap.exists()) {
        const remote = snap.data() as ForYouCacheBundle
        if (isFreshBundle(remote, ttlMs) && matchesSeed(remote)) {
          writeStorageJson(LOCAL_FOR_YOU_KEY, { ...readLocalBundles(), [uid]: remote })
          return remote
        }
        return null
      }
    } catch {
      // Fall back to local cache
    }
  }

  const local = readLocalBundles()[uid]
  if (local && isFreshBundle(local, ttlMs) && matchesSeed(local)) {
    return local
  }
  return null
}

export async function saveCachedForYou(bundle: ForYouCacheBundle): Promise<void> {
  const { db } = getFirebaseServices()
  if (db && bundle.uid !== "guest") {
    try {
      await setDoc(doc(db, "users", bundle.uid, "workspace", "for_you"), bundle, {
        merge: true,
      })
      return
    } catch {
      // Local cache still persists offline
    }
  }
  writeStorageJson(LOCAL_FOR_YOU_KEY, { ...readLocalBundles(), [bundle.uid]: bundle })
}

export async function getForYouHistory(uid: string): Promise<ForYouHistoryEntry[]> {
  const { db } = getFirebaseServices()
  if (db && uid !== "guest") {
    try {
      const snap = await getDoc(doc(db, "users", uid, "workspace", "for_you_history"))
      if (snap.exists()) {
        const remote = (snap.data() as { entries?: ForYouHistoryEntry[] }).entries ?? []
        writeStorageJson(LOCAL_HISTORY_KEY, { ...readLocalHistory(), [uid]: remote })
        return remote
      }
    } catch {}
  }
  return readLocalHistory()[uid] ?? []
}

export async function appendForYouHistory(
  uid: string,
  items: ForYouRecommendation[],
  generatedAt: number,
): Promise<ForYouHistoryEntry[]> {
  const existing = await getForYouHistory(uid)
  const seen = new Set(existing.map((e) => `${e.mediaType}:${e.title.toLowerCase().trim()}`))

  const additions: ForYouHistoryEntry[] = []
  for (const item of items) {
    const key = `${item.mediaType}:${item.title.toLowerCase().trim()}`
    if (seen.has(key)) continue
    seen.add(key)
    additions.push({
      title: item.title,
      creator: item.creatorName,
      mediaType: item.mediaType,
      canonicalId: item.id,
      matchReason: item.matchReason,
      generatedAt,
    })
  }

  const merged = [...additions, ...existing].slice(0, MAX_HISTORY_ENTRIES)

  const { db } = getFirebaseServices()
  if (db && uid !== "guest") {
    try {
      await setDoc(
        doc(db, "users", uid, "workspace", "for_you_history"),
        { entries: merged, updatedAt: generatedAt },
        { merge: true },
      )
      return merged
    } catch {}
  }

  writeStorageJson(LOCAL_HISTORY_KEY, { ...readLocalHistory(), [uid]: merged })
  return merged
}

const EMPTY_ENGAGEMENT: ForYouEngagementState = {
  likedIds: [],
  bookmarkedIds: [],
  savedListIds: [],
  commentsByItem: {},
}

export async function getForYouEngagement(uid: string): Promise<ForYouEngagementState> {
  const { db } = getFirebaseServices()
  if (db && uid !== "guest") {
    try {
      const snap = await getDoc(doc(db, "users", uid, "workspace", "for_you_engagement"))
      if (snap.exists()) {
        const remote = snap.data() as ForYouEngagementState
        const normalized: ForYouEngagementState = {
          likedIds: remote.likedIds ?? [],
          bookmarkedIds: remote.bookmarkedIds ?? [],
          savedListIds: remote.savedListIds ?? [],
          commentsByItem: remote.commentsByItem ?? {},
        }
        writeStorageJson(LOCAL_ENGAGEMENT_KEY, { ...readStorageJson<Record<string, ForYouEngagementState>>(LOCAL_ENGAGEMENT_KEY, {}), [uid]: normalized })
        return normalized
      }
    } catch {
      // Fall back to local engagement cache
    }
  }

  const localAll = readStorageJson<Record<string, ForYouEngagementState>>(
    LOCAL_ENGAGEMENT_KEY,
    {},
  )
  return localAll[uid] ?? EMPTY_ENGAGEMENT
}

export async function saveForYouEngagement(
  uid: string,
  state: ForYouEngagementState,
): Promise<void> {
  const { db } = getFirebaseServices()
  if (db && uid !== "guest") {
    try {
      await setDoc(doc(db, "users", uid, "workspace", "for_you_engagement"), state, {
        merge: true,
      })
      return
    } catch {
      // Local cache retains state offline
    }
  }

  const localAll = readStorageJson<Record<string, ForYouEngagementState>>(
    LOCAL_ENGAGEMENT_KEY,
    {},
  )
  writeStorageJson(LOCAL_ENGAGEMENT_KEY, { ...localAll, [uid]: state })
}
