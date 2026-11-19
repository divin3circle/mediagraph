import { collection, doc, getDoc, getDocs, limit, query, setDoc, vector, where } from "firebase/firestore"
import type { LibraryItem, MediaType } from "@media-graph/shared"
import { getFirebaseServices } from "./firebase"
import { readStorageJson, writeStorageJson } from "./storage"
import {
  buildMediaEmbeddingText,
  deterministicFallbackEmbedding,
} from "./embeddings"

export interface CatalogRecord {
  canonicalId: string
  title: string
  creator: string
  mediaType: MediaType
  coverUrl: string
  vibeTags: string[]
  moodSummary: string
  pacing: string
  releaseYear?: string
  embedding: number[]
  updatedAt: number
}

const LOCAL_CATALOG_KEY = "mediagraph_catalog_v1"

function readLocalCatalog(): Record<string, CatalogRecord> {
  return readStorageJson<Record<string, CatalogRecord>>(LOCAL_CATALOG_KEY, {})
}

function writeLocalCatalogRecord(record: CatalogRecord): void {
  const all = readLocalCatalog()
  all[record.canonicalId] = record
  writeStorageJson(LOCAL_CATALOG_KEY, all)
}

export async function getCatalogRecord(canonicalId: string): Promise<CatalogRecord | null> {
  const local = readLocalCatalog()
  if (local[canonicalId]) return local[canonicalId]

  const { db } = getFirebaseServices()
  if (db) {
    try {
      const snap = await getDoc(doc(db, "catalog", canonicalId))
      if (snap.exists()) {
        const data = snap.data() as Omit<CatalogRecord, "embedding"> & {
          embedding?: { toArray?: () => number[] } | number[]
        }
        const vec = Array.isArray(data.embedding)
          ? data.embedding
          : data.embedding?.toArray?.() ?? []
        const record: CatalogRecord = { ...data, embedding: vec }
        writeLocalCatalogRecord(record)
        return record
      }
    } catch {
      // Fall back to local cache
    }
  }
  return null
}

export async function listCatalogRecords(mediaType?: MediaType): Promise<CatalogRecord[]> {
  const { db } = getFirebaseServices()
  if (db) {
    try {
      const col = collection(db, "catalog")
      const q = mediaType
        ? query(col, where("mediaType", "==", mediaType), limit(50))
        : query(col, limit(50))
      const snaps = await getDocs(q)
      if (!snaps.empty) {
        return snaps.docs.map((d) => {
          const data = d.data() as Omit<CatalogRecord, "embedding"> & {
            embedding?: { toArray?: () => number[] } | number[]
          }
          const vec = Array.isArray(data.embedding)
            ? data.embedding
            : data.embedding?.toArray?.() ?? []
          return { ...data, embedding: vec }
        })
      }
    } catch {
      // Fall back to local cache
    }
  }
  const all = Object.values(readLocalCatalog())
  return mediaType ? all.filter((r) => r.mediaType === mediaType) : all
}

export async function enrichAndCacheCatalogItem(
  item: Pick<LibraryItem, "title" | "creator" | "mediaType" | "vibeTags" | "moodSummary" | "pacing"> & {
    canonicalId?: string
    coverUrl?: string
  },
): Promise<CatalogRecord> {
  let canonicalId =
    item.canonicalId ||
    `${item.mediaType}:${item.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
  let coverUrl = item.coverUrl || ""
  let creator = item.creator
  let moodSummary = item.moodSummary
  let releaseYear: string | undefined

  const cached = await getCatalogRecord(canonicalId)
  if (cached && cached.embedding.length > 0) return cached

  try {
    const enrichRes = await fetch(
      `/api/enrich?title=${encodeURIComponent(item.title)}&mediaType=${item.mediaType}`,
    )
    if (enrichRes.ok) {
      const enriched = (await enrichRes.json()) as {
        canonicalId?: string
        coverUrl?: string
        creator?: string
        overview?: string
        releaseYear?: string
      }
      canonicalId = enriched.canonicalId || canonicalId
      coverUrl = enriched.coverUrl || coverUrl
      creator = enriched.creator || creator
      moodSummary = moodSummary || enriched.overview || ""
      releaseYear = enriched.releaseYear
    }
  } catch {
    // Keep provided metadata when offline
  }

  let embedding: number[] = []
  try {
    const embedRes = await fetch("/api/embed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: item.title,
        creator,
        mediaType: item.mediaType,
        vibeTags: item.vibeTags,
        moodSummary,
        pacing: item.pacing,
      }),
    })
    if (embedRes.ok) {
      const embedData = (await embedRes.json()) as { embedding?: number[] }
      if (Array.isArray(embedData.embedding)) {
        embedding = embedData.embedding
      }
    }
  } catch {
    // Fall back to deterministic local vector
  }

  if (embedding.length === 0) {
    embedding = deterministicFallbackEmbedding(
      buildMediaEmbeddingText({
        title: item.title,
        creator,
        mediaType: item.mediaType,
        vibeTags: item.vibeTags,
        moodSummary,
        pacing: item.pacing,
      }),
    )
  }

  const record: CatalogRecord = {
    canonicalId,
    title: item.title,
    creator,
    mediaType: item.mediaType,
    coverUrl,
    vibeTags: item.vibeTags,
    moodSummary,
    pacing: item.pacing || "measured",
    releaseYear,
    embedding,
    updatedAt: Date.now(),
  }

  writeLocalCatalogRecord(record)

  const { db } = getFirebaseServices()
  if (db) {
    try {
      await setDoc(
        doc(db, "catalog", canonicalId),
        {
          ...record,
          embedding: vector(embedding),
        },
        { merge: true },
      )
    } catch {
      // Local cache retains record
    }
  }

  return record
}
