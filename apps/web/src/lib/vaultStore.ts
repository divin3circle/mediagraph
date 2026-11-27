import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  vector,
} from "firebase/firestore"
import { type LibraryItem } from "@media-graph/shared"
import { getFirebaseServices } from "./firebase"
import { readStorageJson, STORAGE_KEYS, writeStorageJson } from "./storage"
import { enrichAndCacheCatalogItem } from "./catalog"
import { computeCentroidVector } from "./embeddings"

export interface PlaylistTrack {
  id: string
  title: string
  artist: string
  duration: string
  coverUrl: string
  previewUrl?: string
}

export interface VaultPlaylist {
  id: string
  name: string
  description: string
  vibeTag: string
  tracks: PlaylistTrack[]
}

export async function recomputeUserTasteVector(
  uid: string,
  items: LibraryItem[],
): Promise<number[] | null> {
  if (!uid || items.length === 0) return null
  try {
    const records = await Promise.all(
      items.slice(0, 12).map((item) => enrichAndCacheCatalogItem(item)),
    )
    const vectors = records.map((r) => r.embedding).filter((v) => v.length > 0)
    if (vectors.length === 0) return null
    const centroid = computeCentroidVector(vectors)
    const { db } = getFirebaseServices()
    if (db) {
      await setDoc(
        doc(db, "users", uid),
        {
          tasteVector: vector(centroid),
          updatedAt: Date.now(),
        },
        { merge: true },
      )
    }
    return centroid
  } catch {
    return null
  }
}

export function subscribeLibrary(
  uid: string | undefined,
  onData: (items: LibraryItem[]) => void,
): () => void {
  const local = readStorageJson<LibraryItem[] | null>(STORAGE_KEYS.LIBRARY, null)
  onData(local ?? [])

  const { db } = getFirebaseServices()
  if (!db || !uid) return () => {}

  const q = query(collection(db, "users", uid, "library"), orderBy("createdAt", "desc"))
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        const currentLocal = readStorageJson<LibraryItem[] | null>(STORAGE_KEYS.LIBRARY, null)
        if (currentLocal && currentLocal.length === 0) {
          onData([])
        }
        return
      }
      const items = snap.docs.map((d) => d.data() as LibraryItem)
      writeStorageJson(STORAGE_KEYS.LIBRARY, items)
      onData(items)
    },
    () => {
      // Keep local cache on offline/permission errors
    },
  )
}

export async function upsertLibraryItem(
  uid: string | undefined,
  item: LibraryItem,
): Promise<LibraryItem[]> {
  const current = readStorageJson<LibraryItem[]>(STORAGE_KEYS.LIBRARY, [])
  const existsIdx = current.findIndex(
    (x) => x.id === item.id || x.title.toLowerCase() === item.title.toLowerCase(),
  )
  const next =
    existsIdx >= 0
      ? current.map((x, i) => (i === existsIdx ? item : x))
      : [item, ...current]

  writeStorageJson(STORAGE_KEYS.LIBRARY, next)

  const { db } = getFirebaseServices()
  if (db && uid) {
    try {
      await setDoc(doc(db, "users", uid, "library", item.id), item, { merge: true })
    } catch {
      // Retained in local cache
    }
  }

  if (uid) {
    void recomputeUserTasteVector(uid, next)
  }
  return next
}

export async function removeLibraryItem(
  uid: string | undefined,
  itemId: string,
): Promise<LibraryItem[]> {
  const current = readStorageJson<LibraryItem[]>(STORAGE_KEYS.LIBRARY, [])
  const next = current.filter((x) => x.id !== itemId)
  writeStorageJson(STORAGE_KEYS.LIBRARY, next)

  const { db } = getFirebaseServices()
  if (db && uid) {
    try {
      await deleteDoc(doc(db, "users", uid, "library", itemId))
    } catch {
      // Retained in local cache
    }
  }

  if (uid) {
    void recomputeUserTasteVector(uid, next)
  }
  return next
}

export function subscribePlaylists(
  uid: string | undefined,
  onData: (playlists: VaultPlaylist[]) => void,
): () => void {
  const local = readStorageJson<VaultPlaylist[] | null>(STORAGE_KEYS.PLAYLISTS, null)
  onData(local ?? [])

  const { db } = getFirebaseServices()
  if (!db || !uid) return () => {}

  const q = collection(db, "users", uid, "playlists")
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        const currentLocal = readStorageJson<VaultPlaylist[] | null>(STORAGE_KEYS.PLAYLISTS, null)
        if (currentLocal && currentLocal.length === 0) {
          onData([])
        }
        return
      }
      const items = snap.docs.map((d) => d.data() as VaultPlaylist)
      writeStorageJson(STORAGE_KEYS.PLAYLISTS, items)
      onData(items)
    },
    () => {
      // Keep local cache
    },
  )
}

export async function upsertPlaylist(
  uid: string | undefined,
  playlist: VaultPlaylist,
): Promise<VaultPlaylist[]> {
  const current = readStorageJson<VaultPlaylist[]>(STORAGE_KEYS.PLAYLISTS, [])
  const existsIdx = current.findIndex((p) => p.id === playlist.id)
  const next =
    existsIdx >= 0
      ? current.map((p, i) => (i === existsIdx ? playlist : p))
      : [playlist, ...current]

  writeStorageJson(STORAGE_KEYS.PLAYLISTS, next)

  const { db } = getFirebaseServices()
  if (db && uid) {
    try {
      await setDoc(doc(db, "users", uid, "playlists", playlist.id), playlist, { merge: true })
    } catch {
      // Retained in local cache
    }
  }
  return next
}

export async function removePlaylist(
  uid: string | undefined,
  playlistId: string,
): Promise<VaultPlaylist[]> {
  const current = readStorageJson<VaultPlaylist[]>(STORAGE_KEYS.PLAYLISTS, [])
  const next = current.filter((p) => p.id !== playlistId)
  writeStorageJson(STORAGE_KEYS.PLAYLISTS, next)

  const { db } = getFirebaseServices()
  if (db && uid) {
    try {
      await deleteDoc(doc(db, "users", uid, "playlists", playlistId))
    } catch {
      // Retained in local cache
    }
  }
  return next
}
