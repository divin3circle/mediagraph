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
  previewUrl?: string
}

export interface VaultPlaylist {
  id: string
  name: string
  description: string
  vibeTag: string
  tracks: PlaylistTrack[]
}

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
        coverUrl:
          "https://is1-ssl.mzstatic.com/image/thumb/Music128/v4/99/3b/d1/993bd1fa-13ab-7898-6993-bc4da32be961/00724356364752.rgb.jpg/600x600bb.jpg",
        previewUrl:
          "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/39/f0/83/39f083d2-f807-039c-936c-819ff0fbb225/mzaf_2664632352612945926.plus.aac.p.m4a",
      },
      {
        id: "tr-2",
        title: "Time",
        artist: "Hans Zimmer",
        duration: "4:35",
        coverUrl:
          "https://is1-ssl.mzstatic.com/image/thumb/Music221/v4/2b/62/eb/2b62ebd7-aa99-988a-0fee-714162f6fbeb/093624965008.jpg/600x600bb.jpg",
        previewUrl:
          "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/e0/1d/a4/e01da4a2-a75f-7ebf-9971-3d49e17efc57/mzaf_10500078769097048384.plus.aac.p.m4a",
      },
      {
        id: "tr-3",
        title: "Substrata",
        artist: "Biosphere",
        duration: "5:12",
        coverUrl:
          "https://is1-ssl.mzstatic.com/image/thumb/Music122/v4/9b/dc/4e/9bdc4ea6-89dc-bd60-2252-63ec068eed66/5050580665347.png/600x600bb.jpg",
      },
      {
        id: "tr-4",
        title: "andata",
        artist: "Ryuichi Sakamoto",
        duration: "4:16",
        coverUrl:
          "https://is1-ssl.mzstatic.com/image/thumb/Music211/v4/b9/7a/02/b97a0206-d37b-43c8-dda3-6f9795f8e00c/196872221275.jpg/600x600bb.jpg",
        previewUrl:
          "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/43/be/ad/43beadfc-d149-2fea-3de1-c4f80681d366/mzaf_17231525775461443514.plus.aac.p.m4a",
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
        coverUrl:
          "https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/dd/50/c7/dd50c790-99ac-d3d0-f688-167c4c4f4c84/634904032463.png/600x600bb.jpg",
      },
      {
        id: "tr-6",
        title: "Waltz for Debby",
        artist: "Bill Evans Trio",
        duration: "6:54",
        coverUrl:
          "https://is1-ssl.mzstatic.com/image/thumb/Music126/v4/28/a1/59/28a1595d-5592-2490-0399-1c802c34e327/10CMGIM00782.rgb.jpg/600x600bb.jpg",
        previewUrl:
          "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/4b/d6/62/4bd662a5-1435-85c2-3fd4-f95f4999f077/mzaf_4342118010685951964.plus.aac.p.m4a",
      },
      {
        id: "tr-7",
        title: "On the Nature of Daylight",
        artist: "Max Richter",
        duration: "6:11",
        coverUrl:
          "https://is1-ssl.mzstatic.com/image/thumb/Music115/v4/58/ec/d7/58ecd75d-8df8-c05f-5e1a-b144292c6493/17UM1IM64259.rgb.jpg/600x600bb.jpg",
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
        coverUrl:
          "https://image.tmdb.org/t/p/w500/gajva2L0rPYkEWjzgFlBXCAVBE5.jpg",
      },
      {
        id: "tr-9",
        title: "Archangel",
        artist: "Burial",
        duration: "3:58",
        coverUrl:
          "https://is1-ssl.mzstatic.com/image/thumb/Music116/v4/9d/0f/1c/9d0f1c2b-2fae-d8ac-3920-ce9ec5bc85b5/7982.jpg/600x600bb.jpg",
      },
      {
        id: "tr-10",
        title: "Xtal",
        artist: "Aphex Twin",
        duration: "4:54",
        coverUrl:
          "https://is1-ssl.mzstatic.com/image/thumb/Music122/v4/bd/8e/13/bd8e1358-b367-a689-cb84-cebd0b067dc4/634904078263.png/600x600bb.jpg",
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
