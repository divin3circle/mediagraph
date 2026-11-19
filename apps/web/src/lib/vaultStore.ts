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
import { SEED_LIBRARY_ITEMS, type LibraryItem } from "@media-graph/shared"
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
}

export interface VaultPlaylist {
  id: string
  name: string
  description: string
  vibeTag: string
  tracks: PlaylistTrack[]
}

const IMG_BASE = "https://kedhar-components.pages.dev/easel-showcase-template/"

export const SEED_PLAYLISTS: VaultPlaylist[] = [
  {
    id: "pl-dune-ambient",
    name: "Reading Dune — Desert Ambient",
    description:
      "Weightless pedal steel, modular synth drones, and slow-burn atmospheric scores for Arrakis.",
    vibeTag: "desert-mysticism",
    tracks: [
      {
        id: "tr-1",
        title: "An Ending (Ascent)",
        artist: "Brian Eno",
        duration: "4:24",
        coverUrl: IMG_BASE + "a6.webp",
      },
      {
        id: "tr-2",
        title: "Time",
        artist: "Hans Zimmer",
        duration: "4:35",
        coverUrl: IMG_BASE + "a1.webp",
      },
      {
        id: "tr-3",
        title: "Substrata",
        artist: "Biosphere",
        duration: "5:12",
        coverUrl: IMG_BASE + "b5.webp",
      },
      {
        id: "tr-4",
        title: "andata",
        artist: "Ryuichi Sakamoto",
        duration: "4:16",
        coverUrl: IMG_BASE + "b1.webp",
      },
    ],
  },
  {
    id: "pl-rainy-tokyo",
    name: "Rainy Tokyo Late Night",
    description:
      "Nocturnal piano trios and intimate art-rock paired with Haruki Murakami & Celine Song.",
    vibeTag: "quiet-longing",
    tracks: [
      {
        id: "tr-5",
        title: "Weird Fishes / Arpeggi",
        artist: "Radiohead",
        duration: "5:18",
        coverUrl: IMG_BASE + "b6.webp",
      },
      {
        id: "tr-6",
        title: "Waltz for Debby",
        artist: "Bill Evans Trio",
        duration: "6:54",
        coverUrl: IMG_BASE + "a3.webp",
      },
      {
        id: "tr-7",
        title: "On the Nature of Daylight",
        artist: "Max Richter",
        duration: "6:11",
        coverUrl: IMG_BASE + "a4.webp",
      },
    ],
  },
  {
    id: "pl-neon-noir",
    name: "Neon Noir & Late Coding",
    description:
      "Rain-soaked analog synth brass and nocturnal UK garage for Cyberpunk & Blade Runner vibes.",
    vibeTag: "neon-noir",
    tracks: [
      {
        id: "tr-8",
        title: "Blade Runner Blues",
        artist: "Vangelis",
        duration: "8:53",
        coverUrl: IMG_BASE + "b4.webp",
      },
      {
        id: "tr-9",
        title: "Archangel",
        artist: "Burial",
        duration: "3:58",
        coverUrl: IMG_BASE + "a2.webp",
      },
      {
        id: "tr-10",
        title: "Xtal",
        artist: "Aphex Twin",
        duration: "4:54",
        coverUrl: IMG_BASE + "c4.webp",
      },
    ],
  },
]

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
  onData(local ?? SEED_LIBRARY_ITEMS)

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
  const current = readStorageJson<LibraryItem[]>(STORAGE_KEYS.LIBRARY, SEED_LIBRARY_ITEMS)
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
  const current = readStorageJson<LibraryItem[]>(STORAGE_KEYS.LIBRARY, SEED_LIBRARY_ITEMS)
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
  onData(local ?? SEED_PLAYLISTS)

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
  const current = readStorageJson<VaultPlaylist[]>(STORAGE_KEYS.PLAYLISTS, SEED_PLAYLISTS)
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
  const current = readStorageJson<VaultPlaylist[]>(STORAGE_KEYS.PLAYLISTS, SEED_PLAYLISTS)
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
