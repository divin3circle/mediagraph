import { doc, getDoc, setDoc } from "firebase/firestore"
import type { ForYouRecommendation } from "@/mock/forYouData"
import { getFirebaseServices } from "./firebase"
import { readStorageJson, writeStorageJson } from "./storage"

export interface ForYouCacheBundle {
  uid: string
  seedHash: string
  items: ForYouRecommendation[]
  source: "gemini" | "fallback"
  generatedAt: number
}

const LOCAL_FOR_YOU_KEY = "mediagraph_for_you_v1"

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

export async function getCachedForYou(
  uid: string,
  seedHash: string,
): Promise<ForYouCacheBundle | null> {
  const localAll = readLocalBundles()
  const local = localAll[uid]
  if (local && local.items.length > 0 && (!seedHash || local.seedHash === seedHash)) {
    return local
  }

  const { db } = getFirebaseServices()
  if (db && uid !== "guest") {
    try {
      const snap = await getDoc(doc(db, "users", uid, "workspace", "for_you"))
      if (snap.exists()) {
        const remote = snap.data() as ForYouCacheBundle
        if (remote.items?.length > 0 && (!seedHash || remote.seedHash === seedHash)) {
          writeStorageJson(LOCAL_FOR_YOU_KEY, { ...localAll, [uid]: remote })
          return remote
        }
      }
    } catch {
      // Fall back to local cache
    }
  }

  // If seedHash changed slightly, still return stale local if requested? No, return null so fresh seeds regenerate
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
