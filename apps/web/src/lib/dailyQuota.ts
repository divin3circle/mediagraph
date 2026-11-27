import { doc, getDoc, runTransaction, type Firestore } from "firebase/firestore"
import { getFirebaseServices } from "./firebase"
import { readStorageJson, writeStorageJson } from "./storage"

export const DAILY_GENERATION_LIMIT = 5

export const QUOTA_DENIED_TITLE = "Daily cloud AI limit reached"
export const QUOTA_DENIED_DESCRIPTION =
  "Free plans include 5 cloud AI generations per day. Switch the AI engine to Gemini Nano for unlimited on-device generations, or come back tomorrow."

export class DailyQuotaError extends Error {
  constructor() {
    super(QUOTA_DENIED_TITLE)
    this.name = "DailyQuotaError"
  }
}

export interface QuotaState {
  date: string
  used: number
  limit: number
  /** Epoch ms when the daily counter resets (next local midnight). */
  resetsAt: number
}

export interface QuotaConsumption {
  allowed: boolean
  state: QuotaState
  /** True when this opId was newly counted (vs an idempotent retry). */
  counted: boolean
}

const LOCAL_QUOTA_KEY = "mediagraph_quota_v1"

export function newOperationId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID()
  return `op-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10)
}

function nextLocalMidnight(): number {
  const d = new Date()
  d.setHours(24, 0, 0, 0)
  return d.getTime()
}

function quotaState(date: string, used: number): QuotaState {
  return { date, used, limit: DAILY_GENERATION_LIMIT, resetsAt: nextLocalMidnight() }
}

function readLocalQuota(date: string): { ops: Record<string, true>; count: number } {
  const all = readStorageJson<Record<string, { ops: Record<string, true>; count: number }>>(
    LOCAL_QUOTA_KEY,
    {},
  )
  return all[date] ?? { ops: {}, count: 0 }
}

function writeLocalQuota(date: string, value: { ops: Record<string, true>; count: number }): void {
  const all = readStorageJson<Record<string, { ops: Record<string, true>; count: number }>>(
    LOCAL_QUOTA_KEY,
    {},
  )
  all[date] = value
  writeStorageJson(LOCAL_QUOTA_KEY, all)
}

export async function getQuotaState(uid: string | undefined): Promise<QuotaState> {
  const date = todayKey()
  const { db } = getFirebaseServices()

  if (db && uid) {
    try {
      const snap = await getDoc(doc(db, "users", uid, "quota", date))
      if (snap.exists()) {
        const data = snap.data() as { count?: number }
        return quotaState(date, data.count ?? 0)
      }
    } catch {
      // Fall through to local fallback
    }
  }

  return quotaState(date, readLocalQuota(date).count)
}

/**
 * Counts one cloud AI operation against the user's daily free-plan quota.
 * Operations are idempotent per opId so retries of the same run never
 * double-count. On-device (Nano) operations never call this.
 *
 * Enforced twice: once here (race-safe transaction) and once more by
 * Firestore security rules so a modified client cannot jump the counter.
 */
export async function consumeQuotaOp(
  uid: string | undefined,
  opId: string,
): Promise<QuotaConsumption> {
  const date = todayKey()
  const { db } = getFirebaseServices()

  if (db && uid) {
    try {
      return await consumeQuotaFirestore(db, uid, date, opId)
    } catch (err) {
      if (err instanceof DailyQuotaError) throw err
      // Permission/offline errors fall back to local counting
    }
  }

  const current = readLocalQuota(date)
  if (current.ops[opId]) return { allowed: true, state: quotaState(date, current.count), counted: false }
  if (current.count >= DAILY_GENERATION_LIMIT) {
    throw new DailyQuotaError()
  }
  writeLocalQuota(date, { ops: { ...current.ops, [opId]: true }, count: current.count + 1 })
  return { allowed: true, state: quotaState(date, current.count + 1), counted: true }
}

async function consumeQuotaFirestore(
  db: Firestore,
  uid: string,
  date: string,
  opId: string,
): Promise<QuotaConsumption> {
  const ref = doc(db, "users", uid, "quota", date)
  let counted = false
  let used = 0

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref)
    const ops: Record<string, true> = snap.exists()
      ? ((snap.data() as { ops?: Record<string, true> }).ops ?? {})
      : {}
    used = snap.exists() ? ((snap.data() as { count?: number }).count ?? 0) : 0

    if (ops[opId]) {
      counted = false
      return
    }
    if (used >= DAILY_GENERATION_LIMIT) {
      counted = false
      throw new DailyQuotaError()
    }
    tx.set(
      ref,
      { ops: { ...ops, [opId]: true }, count: used + 1, date },
      { merge: true },
    )
    counted = true
    used += 1
  })

  return { allowed: true, state: quotaState(date, used), counted }
}
