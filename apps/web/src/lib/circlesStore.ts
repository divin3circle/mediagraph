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
  type MediaType,
  type RoomConsensusPick,
  type RoomMemberProfile,
  type SocialCircleRoomType,
} from "@media-graph/shared"
import { getFirebaseServices } from "./firebase"
import { readStorageJson, STORAGE_KEYS, writeStorageJson } from "./storage"
import { listCatalogRecords } from "./catalog"
import { SEED_CIRCLES, type CircleMember, type SocialCircle } from "@/mock/circlesData"

export interface FirestoreCircleDoc extends SocialCircle {
  memberIds: string[]
  createdBy: string
  updatedAt: number
}

export function subscribeUserCircles(
  uid: string | undefined,
  onData: (circles: SocialCircle[]) => void,
): () => void {
  const local = readStorageJson<SocialCircle[] | null>(STORAGE_KEYS.CIRCLES, null)
  onData(local ?? SEED_CIRCLES)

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
        if (currentLocal && currentLocal.length === 0) onData([])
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
        topVibes: ["slow-burn", "analog-warmth"],
        sampleTitles: ["Dune", "Past Lives"],
        activeTonight: true,
      },
      {
        uid: "u-maya",
        displayName: "Maya",
        initials: "MY",
        accent: "#8b5cf6",
        topVibes: ["quiet-longing", "liminal-architecture"],
        sampleTitles: ["Her", "After Yang"],
        activeTonight: true,
      },
    ],
  }

  const existing = readStorageJson<SocialCircle[]>(STORAGE_KEYS.CIRCLES, SEED_CIRCLES)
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
): Promise<{ circle: SocialCircle; status: "joined" | "existing" }> {
  const code = rawCode.trim().toUpperCase()
  const localCircles = readStorageJson<SocialCircle[]>(STORAGE_KEYS.CIRCLES, SEED_CIRCLES)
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
        const newMember: CircleMember = {
          uid,
          displayName: displayName || "You",
          initials: (displayName || "YO").slice(0, 2).toUpperCase(),
          accent: "#10b981",
          topVibes: ["atmospheric", "slow-burn"],
          sampleTitles: ["Dune"],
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

  const joined: SocialCircle = {
    id: `circle-${Date.now()}`,
    name: `Circle ${code.slice(-4)}`,
    roomType: "mixed",
    inviteCode: code,
    members: SEED_CIRCLES[0].members,
  }
  writeStorageJson(STORAGE_KEYS.CIRCLES, [joined, ...localCircles])
  return { circle: joined, status: "joined" }
}

export async function updateCircleRoom(
  uid: string | undefined,
  circle: SocialCircle,
): Promise<void> {
  const existing = readStorageJson<SocialCircle[]>(STORAGE_KEYS.CIRCLES, SEED_CIRCLES)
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

export async function synthesizeGroupCentroidConsensus(
  circle: SocialCircle,
  presentMembers: CircleMember[],
  customGoal?: string,
): Promise<RoomConsensusPick[]> {
  const targetFormat: MediaType | "all" =
    circle.roomType === "watch_night"
      ? "movie"
      : circle.roomType === "book_club"
        ? "book"
        : circle.roomType === "listening_circle"
          ? "music"
          : "all"

  const combinedVibes = Array.from(
    new Set(presentMembers.flatMap((m) => m.topVibes)),
  ).join(", ")
  const combinedSamples = Array.from(
    new Set(presentMembers.flatMap((m) => m.sampleTitles)),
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
  const memberProfiles: RoomMemberProfile[] = presentMembers.map((m) => ({
    userId: m.userId || m.uid,
    displayName: m.displayName,
    avatarPic: m.avatarPic || "",
    topVibes: m.topVibes,
    sampleTitles: m.sampleTitles,
  }))

  const combinedGoal = [customGoal, vectorHints].filter(Boolean).join(" ") || undefined
  const res = await generateGroupConsensus(
    circle.roomType,
    memberProfiles,
    app,
    combinedGoal,
  )
  return res.data
}
