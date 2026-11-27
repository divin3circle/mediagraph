export type MediaType = "movie" | "book" | "music"

export type InferenceSource = "on-device" | "cloud"

export type HybridRoutingMode = "prefer_on_device" | "prefer_cloud"

export interface InferenceTelemetry {
  source: InferenceSource
  modeRequested: HybridRoutingMode
  modelName: string
  latencyMs: number
  offlineCapable: boolean
  timestamp: string
  detail?: string
  usedFallback?: boolean
}

export interface ExtractedMediaPayload {
  title: string
  mediaType: MediaType
  creator: string
  releaseYear?: string
  vibeTags: string[]
  moodSummary: string
  pacing?: "slow-burn" | "measured" | "kinetic" | "hypnotic"
}

export interface LibraryItem extends ExtractedMediaPayload {
  id: string
  canonicalId: string
  coverUrl: string
  externalUrl?: string
  curatorNote: string
  inferenceSource: InferenceSource
  latencyMs?: number
  createdAt: number
}

export interface CrossMediaMatch {
  title: string
  mediaType: MediaType
  creator: string
  matchScore: number
  sharedVibes: string[]
  reason: string
  listeningContext?: string
}

export type SoundtrackPhase = "Opening" | "Tension" | "Climax" | "Afterglow"

export interface SoundtrackCandidate extends CrossMediaMatch {
  phase: SoundtrackPhase
}

export interface MoodFilterQuery {
  targetMediaTypes: MediaType[]
  requiredVibes: string[]
  excludedElements: string[]
  pacingPreference?: string
  summaryInterpretation: string
}

export interface RoomConsensusPick {
  title: string
  mediaType: MediaType
  creator: string
  reason: string
  matchScore: number
  satisfiedMembers: string[]
  sharedVibes: string[]
}

export interface RoomMemberProfile {
  userId: string
  displayName: string
  avatarPic: string
  topVibes: string[]
  sampleTitles: string[]
}

export interface SocialRoom {
  id: string
  code: string
  name: string
  type: "watch_night" | "book_club"
  hostId: string
  members: RoomMemberProfile[]
  consensusResults: RoomConsensusPick[]
  inferenceSource?: InferenceSource
  latencyMs?: number
  updatedAt: number
}

export interface TasteEdge {
  id: string
  sourceId: string
  targetId: string
  sharedVibes: string[]
  weight: number
}
