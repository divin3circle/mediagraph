import { deleteDoc, doc, getDoc, setDoc } from "firebase/firestore"
import { getFirebaseServices } from "./firebase"
import { readStorageJson, writeStorageJson } from "./storage"

export const GENERATION_TTL_MS = 24 * 60 * 60 * 1000

export interface GenerationEntry<T> {
  payload: T
  generatedAt: number
}

const LOCAL_GENERATIONS_KEY = "mediagraph_generations_v1"

function sanitizeDocId(kind: string, key: string): string {
  return `${kind}_${key}`.replace(/[^a-zA-Z0-9_-]/g, "_")
}

function readLocalEntry<T>(docId: string): GenerationEntry<T> | null {
  const all = readStorageJson<Record<string, GenerationEntry<T>>>(LOCAL_GENERATIONS_KEY, {})
  return all[docId] ?? null
}

function writeLocalEntry<T>(docId: string, entry: GenerationEntry<T>): void {
  const all = readStorageJson<Record<string, GenerationEntry<T>>>(LOCAL_GENERATIONS_KEY, {})
  all[docId] = entry
  writeStorageJson(LOCAL_GENERATIONS_KEY, all)
}

function isFresh<T>(entry: GenerationEntry<T> | null, ttlMs: number): entry is GenerationEntry<T> {
  return Boolean(entry && entry.payload != null && Date.now() - entry.generatedAt <= ttlMs)
}

export async function getCachedGeneration<T>(
  uid: string | undefined,
  kind: string,
  key: string,
  ttlMs: number = GENERATION_TTL_MS,
): Promise<T | null> {
  const docId = sanitizeDocId(kind, key)
  const { db } = getFirebaseServices()

  if (db && uid) {
    try {
      const snap = await getDoc(doc(db, "users", uid, "generations", docId))
      if (snap.exists()) {
        const entry = snap.data() as GenerationEntry<T>
        if (isFresh(entry, ttlMs)) return entry.payload
        void deleteDoc(doc(db, "users", uid, "generations", docId)).catch(() => {})
        return null
      }
    } catch {
      // Fall through to the local fallback
    }
  }

  const local = readLocalEntry<T>(docId)
  return isFresh(local, ttlMs) ? local.payload : null
}

export async function setCachedGeneration<T>(
  uid: string | undefined,
  kind: string,
  key: string,
  payload: T,
): Promise<void> {
  const docId = sanitizeDocId(kind, key)
  const entry: GenerationEntry<T> = { payload, generatedAt: Date.now() }
  const { db } = getFirebaseServices()

  if (db && uid) {
    try {
      await setDoc(doc(db, "users", uid, "generations", docId), entry, { merge: true })
      return
    } catch {
      // Fall through to the local fallback
    }
  }

  writeLocalEntry(docId, entry)
}
