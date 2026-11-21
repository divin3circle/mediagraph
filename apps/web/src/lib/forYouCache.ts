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

export async function getCachedForYou(
  uid: string,
  _seedHash?: string,
): Promise<ForYouCacheBundle | null> {
  const localAll = readLocalBundles()
  const local = localAll[uid]
  if (local && local.items.length > 0) {
    return local
  }

  const { db } = getFirebaseServices()
  if (db && uid !== "guest") {
    try {
      const snap = await getDoc(doc(db, "users", uid, "workspace", "for_you"))
      if (snap.exists()) {
        const remote = snap.data() as ForYouCacheBundle
        if (remote.items?.length > 0) {
          writeStorageJson(LOCAL_FOR_YOU_KEY, { ...localAll, [uid]: remote })
          return remote
        }
      }
    } catch {
      // Fall back to local cache
    }
  }

  return null
}

export async function saveCachedForYou(bundle: ForYouCacheBundle): Promise<void> {
  const localAll = readLocalBundles()
  writeStorageJson(LOCAL_FOR_YOU_KEY, { ...localAll, [bundle.uid]: bundle })

  const { db } = getFirebaseServices()
  if (db && bundle.uid !== "guest") {
    try {
      await setDoc(doc(db, "users", bundle.uid, "workspace", "for_you"), bundle, {
        merge: true,
      })
    } catch {
      // Local cache still persists offline
    }
  }
}

export async function getForYouHistory(uid: string): Promise<ForYouHistoryEntry[]> {
  const localAll = readLocalHistory()
  const local = localAll[uid]
  if (local && local.length > 0) return local

  const { db } = getFirebaseServices()
  if (db && uid !== "guest") {
    try {
      const snap = await getDoc(doc(db, "users", uid, "workspace", "for_you_history"))
      if (snap.exists()) {
        const remote = (snap.data() as { entries?: ForYouHistoryEntry[] }).entries ?? []
        if (remote.length > 0) {
          writeStorageJson(LOCAL_HISTORY_KEY, { ...localAll, [uid]: remote })
          return remote
        }
      }
    } catch {}
  }
  return []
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
  const localAll = readLocalHistory()
  writeStorageJson(LOCAL_HISTORY_KEY, { ...localAll, [uid]: merged })

  const { db } = getFirebaseServices()
  if (db && uid !== "guest") {
    try {
      await setDoc(
        doc(db, "users", uid, "workspace", "for_you_history"),
        { entries: merged, updatedAt: generatedAt },
        { merge: true },
      )
    } catch {}
  }

  return merged
}

const EMPTY_ENGAGEMENT: ForYouEngagementState = {
  likedIds: [],
  bookmarkedIds: [],
  savedListIds: [],
  commentsByItem: {},
}

export async function getForYouEngagement(uid: string): Promise<ForYouEngagementState> {
  const localAll = readStorageJson<Record<string, ForYouEngagementState>>(
    LOCAL_ENGAGEMENT_KEY,
    {},
  )
  const local = localAll[uid]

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
        writeStorageJson(LOCAL_ENGAGEMENT_KEY, { ...localAll, [uid]: normalized })
        return normalized
      }
    } catch {
      // Fall back to local engagement cache
    }
  }

  return local ?? EMPTY_ENGAGEMENT
}

export async function saveForYouEngagement(
  uid: string,
  state: ForYouEngagementState,
): Promise<void> {
  const localAll = readStorageJson<Record<string, ForYouEngagementState>>(
    LOCAL_ENGAGEMENT_KEY,
    {},
  )
  writeStorageJson(LOCAL_ENGAGEMENT_KEY, { ...localAll, [uid]: state })

  const { db } = getFirebaseServices()
  if (db && uid !== "guest") {
    try {
      await setDoc(doc(db, "users", uid, "workspace", "for_you_engagement"), state, {
        merge: true,
      })
    } catch {
      // Local cache retains state offline
    }
  }
}
