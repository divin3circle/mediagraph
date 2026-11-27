import {
  arrayUnion,
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
} from "firebase/firestore"
import {
  generateGroupConsensus,
  type InferenceTelemetry,
  type LibraryItem,
  type MediaType,
  type RoomConsensusPick,
  type RoomMemberProfile,
  type SocialCircleRoomType,
} from "@media-graph/shared"
import { getFirebaseServices } from "./firebase"
import { readStorageJson, STORAGE_KEYS, writeStorageJson } from "./storage"
import { listCatalogRecords } from "./catalog"
import { buildMediaEmbeddingText, computeCentroidVector, cosineSimilarity, deterministicFallbackEmbedding } from "./embeddings"
import { type CircleMember, type SocialCircle } from "@/mock/circlesData"

export interface FirestoreCircleDoc extends SocialCircle {
  memberIds: string[]
  createdBy: string
  updatedAt: number
}

export interface MemberTaste {
  topVibes: string[]
  sampleTitles: string[]
  itemCount: number
  embeddingTexts: string[]
}

function tasteFromItems(items: LibraryItem[]): MemberTaste {
  const vibeCounts = new Map<string, number>()
  for (const item of items) {
    for (const v of item.vibeTags ?? []) {
      vibeCounts.set(v, (vibeCounts.get(v) ?? 0) + 1)
    }
  }
  const topVibes = [...vibeCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([v]) => v)
  return {
    topVibes,
    sampleTitles: items.slice(0, 4).map((i) => i.title),
    itemCount: items.length,
    embeddingTexts: items
      .slice(0, 8)
      .map((i) =>
        buildMediaEmbeddingText({
          title: i.title,
          creator: i.creator,
          mediaType: i.mediaType,
          vibeTags: i.vibeTags,
          moodSummary: i.moodSummary,
          pacing: i.pacing,
        }),
      ),
  }
}

/**
 * Derives a member's taste profile from their actual Vault library.
 * Reads the member's Firestore library; for the signed-in user a local
 * Vault fallback is allowed when Firestore is unreachable. Returns null
 * when no library data exists anywhere.
 */
export async function deriveMemberTaste(
  uid: string,
  options: { allowLocal?: boolean } = {},
): Promise<MemberTaste | null> {
  const { db } = getFirebaseServices()
  if (db) {
    try {
      const snap = await getDocs(collection(db, "users", uid, "library"))
      const items = snap.docs.map((d) => d.data() as LibraryItem)
      if (items.length > 0) return tasteFromItems(items)
    } catch {
      // Fall through to local cache
    }
  }
  if (options.allowLocal && typeof window !== "undefined") {
    const local = readStorageJson<LibraryItem[]>(STORAGE_KEYS.LIBRARY, [])
    if (local.length > 0) return tasteFromItems(local)
  }
  return null
}

function consensusFitPercent(cosine: number): number {
  return Math.max(70, Math.min(99, Math.round(70 + cosine * 29)))
}

/**
 * Re-scores consensus picks by their embedding distance to the group's
 * real taste centroid (each member's actual Vault items). Falls back to
 * the AI-provided scores when embedding is unreachable.
 */
async function scorePicksAgainstGroupCentroid(
  tastes: Array<MemberTaste | null>,
  picks: RoomConsensusPick[],
  preferLocal = false,
): Promise<RoomConsensusPick[]> {
  const memberTexts = tastes.flatMap((t) => t?.embeddingTexts ?? [])
  if (memberTexts.length === 0) return picks
  const pickTexts = picks.map((p) =>
    buildMediaEmbeddingText({
      title: p.title,
      creator: p.creator,
      mediaType: p.mediaType,
      vibeTags: p.sharedVibes,
      moodSummary: p.reason,
    }),
  )

  let memberVecs: number[][]
  let pickVecs: number[][]
  if (preferLocal) {
    memberVecs = memberTexts.map((t) => deterministicFallbackEmbedding(t))
    pickVecs = pickTexts.map((t) => deterministicFallbackEmbedding(t))
  } else {
    try {
      const res = await fetch("/api/embed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texts: [...memberTexts, ...pickTexts] }),
        signal: AbortSignal.timeout(8000),
      })
      if (!res.ok) throw new Error("embed failed")
      const data = (await res.json()) as { embeddings?: number[][] }
      const vectors = data.embeddings ?? []
      if (vectors.length !== memberTexts.length + pickTexts.length) {
        throw new Error("embed count mismatch")
      }
      memberVecs = vectors.slice(0, memberTexts.length)
      pickVecs = vectors.slice(memberTexts.length)
    } catch {
      memberVecs = memberTexts.map((t) => deterministicFallbackEmbedding(t))
      pickVecs = pickTexts.map((t) => deterministicFallbackEmbedding(t))
    }
  }

  const centroid = computeCentroidVector(memberVecs)
  if (centroid.length === 0) return picks
  return picks.map((p, i) => ({
    ...p,
    matchScore: consensusFitPercent(cosineSimilarity(centroid, pickVecs[i] ?? [])),
  }))
}

export interface FirestoreCircleDoc extends SocialCircle {
  memberIds: string[]
  createdBy: string
  updatedAt: number
}

export function isSimulatedMember(circle: SocialCircle, member: CircleMember): boolean {
  return (
    member.simulated ??
    !(circle as FirestoreCircleDoc).memberIds?.includes(member.uid)
  )
}

export function subscribeUserCircles(
  uid: string | undefined,
  onData: (circles: SocialCircle[]) => void,
): () => void {
  const local = readStorageJson<SocialCircle[] | null>(STORAGE_KEYS.CIRCLES, null)
  onData(local ?? [])

  const { db } = getFirebaseServices()
  if (!db || !uid) return () => {}

  const q = query(
    collection(db, "circles"),
    where("memberIds", "array-contains", uid),
  )

  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        const currentLocal = readStorageJson<SocialCircle[] | null>(STORAGE_KEYS.CIRCLES, null)
        if (!currentLocal || currentLocal.length === 0) onData([])
        return
      }
      const docs = snap.docs.map((d) => d.data() as FirestoreCircleDoc)
      docs.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      writeStorageJson(STORAGE_KEYS.CIRCLES, docs)
      onData(docs)
    },
    () => {
      // Retain local cache on offline/permission errors
    },
  )
}

export async function createCircleRoom(
  uid: string | undefined,
  displayName: string,
  name: string,
  roomType: SocialCircleRoomType,
): Promise<SocialCircle> {
  const code = `MG-${Math.random().toString(36).substring(2, 6).toUpperCase()}`
  const initials = displayName.slice(0, 2).toUpperCase() || "YO"
  const ownTaste = uid ? await deriveMemberTaste(uid, { allowLocal: true }) : null
  const circle: FirestoreCircleDoc = {
    id: `circle-${Date.now()}`,
    name,
    roomType,
    inviteCode: code,
    createdBy: uid || "u-you",
    memberIds: uid ? [uid] : ["u-you"],
    updatedAt: Date.now(),
    members: [
      {
        uid: uid || "u-you",
        displayName: displayName || "You",
        initials,
        accent: "#10b981",
        topVibes: ownTaste?.topVibes.length
          ? ownTaste.topVibes
          : ["slow-burn", "analog-warmth"],
        sampleTitles: ownTaste?.sampleTitles.length
          ? ownTaste.sampleTitles
          : ["Dune", "Past Lives"],
        activeTonight: true,
      },
    ],
  }

  const existing = readStorageJson<SocialCircle[]>(STORAGE_KEYS.CIRCLES, [])
  writeStorageJson(STORAGE_KEYS.CIRCLES, [circle, ...existing])

  const { db } = getFirebaseServices()
  if (db && uid) {
    try {
      await setDoc(doc(db, "circles", circle.id), circle, { merge: true })
    } catch {
      // Retained in local cache
    }
  }

  return circle
}

export async function joinCircleByInviteCode(
  uid: string | undefined,
  displayName: string,
  rawCode: string,
): Promise<{ circle: SocialCircle; status: "joined" | "existing" } | null> {
  const code = rawCode.trim().toUpperCase()
  const localCircles = readStorageJson<SocialCircle[]>(STORAGE_KEYS.CIRCLES, [])
  const localMatch = localCircles.find((c) => c.inviteCode.toUpperCase() === code)

  const { db } = getFirebaseServices()
  if (db && uid) {
    try {
      const q = query(
        collection(db, "circles"),
        where("inviteCode", "==", code),
        limit(1),
      )
      const snaps = await getDocs(q)
      if (!snaps.empty) {
        const remoteDoc = snaps.docs[0].data() as FirestoreCircleDoc
        const alreadyMember = remoteDoc.members.some((m) => m.uid === uid)
        const joinerTaste = await deriveMemberTaste(uid, { allowLocal: true })
        const newMember: CircleMember = {
          uid,
          displayName: displayName || "You",
          initials: (displayName || "YO").slice(0, 2).toUpperCase(),
          accent: "#10b981",
          topVibes: joinerTaste?.topVibes.length
            ? joinerTaste.topVibes
            : ["atmospheric", "slow-burn"],
          sampleTitles: joinerTaste?.sampleTitles.length
            ? joinerTaste.sampleTitles
            : ["Dune"],
          activeTonight: true,
        }
        const updatedMembers = alreadyMember
          ? remoteDoc.members
          : [...remoteDoc.members, newMember]

        await setDoc(
          doc(db, "circles", remoteDoc.id),
          {
            memberIds: arrayUnion(uid),
            members: updatedMembers,
            updatedAt: Date.now(),
          },
          { merge: true },
        )

        const updatedCircle: SocialCircle = { ...remoteDoc, members: updatedMembers }
        const mergedLocal = [
          updatedCircle,
          ...localCircles.filter((c) => c.id !== updatedCircle.id),
        ]
        writeStorageJson(STORAGE_KEYS.CIRCLES, mergedLocal)
        return { circle: updatedCircle, status: alreadyMember ? "existing" : "joined" }
      }
    } catch {
      // Fall back to local match
    }
  }

  if (localMatch) {
    return { circle: localMatch, status: "existing" }
  }

  return null
}

export async function updateCircleRoom(
  uid: string | undefined,
  circle: SocialCircle,
): Promise<void> {
  const existing = readStorageJson<SocialCircle[]>(STORAGE_KEYS.CIRCLES, [])
  const next = existing.map((c) => (c.id === circle.id ? circle : c))
  writeStorageJson(STORAGE_KEYS.CIRCLES, next)

  const { db } = getFirebaseServices()
  if (db && uid) {
    try {
      await setDoc(
        doc(db, "circles", circle.id),
        {
          ...circle,
          memberIds: Array.from(
            new Set([uid, ...circle.members.map((m) => m.uid)]),
          ),
          updatedAt: Date.now(),
        },
        { merge: true },
      )
    } catch {
      // Retained in local cache
    }
  }
}

export interface ConsensusSynthesisResult {
  picks: RoomConsensusPick[]
  telemetry: InferenceTelemetry
}

export async function synthesizeGroupCentroidConsensus(
  circle: SocialCircle,
  presentMembers: CircleMember[],
  customGoal?: string,
  currentUserId?: string,
  opts: { preferLocalScoring?: boolean } = {},
): Promise<ConsensusSynthesisResult> {
  const targetFormat: MediaType | "all" =
    circle.roomType === "watch_night"
      ? "movie"
      : circle.roomType === "book_club"
        ? "book"
        : circle.roomType === "listening_circle"
          ? "music"
          : "all"

  // Resolve each present member's taste from their real Vault library.
  const tastes = await Promise.all(
    presentMembers.map((m) =>
      deriveMemberTaste(m.userId || m.uid, { allowLocal: (m.userId || m.uid) === currentUserId }),
    ),
  )

  const combinedVibes = Array.from(
    new Set(
      presentMembers.flatMap((m, i) =>
        tastes[i]?.topVibes.length ? tastes[i].topVibes : m.topVibes,
      ),
    ),
  ).join(", ")
  const combinedSamples = Array.from(
    new Set(
      presentMembers.flatMap((m, i) =>
        tastes[i]?.sampleTitles.length ? tastes[i].sampleTitles : m.sampleTitles,
      ),
    ),
  ).join(", ")

  let vectorHints = ""
  try {
    const catalog = await listCatalogRecords(
      targetFormat === "all" ? undefined : targetFormat,
    )
    const res = await fetch("/api/recommend", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        queryText: `Group vibes: ${combinedVibes}. Favorites: ${combinedSamples}.${
          customGoal ? ` Constraint: ${customGoal}` : ""
        }`,
        targetFormat,
        limit: 5,
        candidates: catalog.length > 0 ? catalog : undefined,
      }),
    })
    if (res.ok) {
      const data = (await res.json()) as {
        results?: Array<{ title: string; matchScore: number }>
      }
      if (data.results?.length) {
        vectorHints = ` (Top semantic candidates: ${data.results
          .slice(0, 3)
          .map((r) => `${r.title} ${r.matchScore}%`)
          .join(", ")})`
      }
    }
  } catch {
    // Proceed with direct AI consensus if offline
  }

  const { app } = getFirebaseServices()
  const memberProfiles: RoomMemberProfile[] = presentMembers.map((m, i) => ({
    userId: m.userId || m.uid,
    displayName: m.displayName,
    avatarPic: m.avatarPic || "",
    topVibes: tastes[i]?.topVibes.length ? tastes[i].topVibes : m.topVibes,
    sampleTitles: tastes[i]?.sampleTitles.length ? tastes[i].sampleTitles : m.sampleTitles,
  }))

  const combinedGoal = [customGoal, vectorHints].filter(Boolean).join(" ") || undefined
  const res = await generateGroupConsensus(
    circle.roomType,
    memberProfiles,
    app,
    combinedGoal,
  )
  const scored = await scorePicksAgainstGroupCentroid(tastes, res.data, opts.preferLocalScoring)
  return { picks: scored, telemetry: res.telemetry }
}
