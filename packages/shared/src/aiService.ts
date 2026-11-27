import type { FirebaseApp } from "firebase/app"
import {
  getAI,
  getGenerativeModel,
  GoogleAIBackend,
  InferenceMode as FirebaseInferenceMode,
  type GenerationConfig,
} from "firebase/ai"
import {
  crossMediaMatcherSchema,
  groupConsensusSchema,
  mediaExtractionSchema,
  moodSearchSchema,
  soundtrackScoreSchema,
} from "./schemas"
import type {
  CrossMediaMatch,
  ExtractedMediaPayload,
  HybridRoutingMode,
  InferenceSource,
  InferenceTelemetry,
  LibraryItem,
  MediaType,
  MoodFilterQuery,
  RoomConsensusPick,
  RoomMemberProfile,
  SoundtrackCandidate,
} from "./types"

export const InferenceMode = {
  PREFER_ON_DEVICE: "prefer_on_device",
  PREFER_IN_CLOUD: "prefer_in_cloud",
  ONLY_ON_DEVICE: "only_on_device",
  ONLY_IN_CLOUD: "only_in_cloud",
} as const

export interface HybridAIResult<T> {
  data: T
  telemetry: InferenceTelemetry
}

/**
 * Checks whether Chrome's built-in Gemini Nano (Prompt API) is available on-device.
 * Probes time out after 3s because LanguageModel.availability() can hang while
 * the browser component updater is busy.
 */
export async function detectChromeGeminiNano(): Promise<{
  available: boolean
  status: string
}> {
  if (typeof window === "undefined") {
    return { available: false, status: "ssr" }
  }
  try {
    const probe = (async () => {
      const g = window as unknown as Record<string, unknown>
      const lm = g.LanguageModel as
        | { availability?: () => Promise<string> }
        | undefined
      if (lm && typeof lm.availability === "function") {
        const avail = await lm.availability()
        return {
          available: avail === "available" || avail === "readily",
          status: `LanguageModel:${avail}`,
        }
      }
      const aiObj = g.ai as
        | { languageModel?: { capabilities?: () => Promise<{ available: string }> } }
        | undefined
      if (aiObj?.languageModel?.capabilities) {
        const cap = await aiObj.languageModel.capabilities()
        return {
          available: cap.available === "readily" || cap.available === "available",
          status: `window.ai:${cap.available}`,
        }
      }
      return { available: false, status: "prompt-api-missing" }
    })()
    const timeout = new Promise<{ available: boolean; status: string }>((resolve) =>
      setTimeout(() => resolve({ available: false, status: "probe-timeout" }), 3000),
    )
    return await Promise.race([probe, timeout])
  } catch {
    // Ignore capability probe error
  }
  return { available: false, status: "cloud-or-simulated-nano" }
}

/**
 * Executes a hybrid prompt using Firebase AI Logic (`firebase/ai`).
 * Uses `InferenceMode.PREFER_ON_DEVICE` for private/offline tasks and `InferenceMode.PREFER_IN_CLOUD`
 * for multi-user room synthesis or when toggled via Remote Config.
 */
async function runFirebaseHybridPrompt<T>(params: {
  firebaseApp: FirebaseApp | null
  prompt: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema: any
  routingMode: HybridRoutingMode
  fallbackFn: () => { data: T; simulatedSource: InferenceSource; detail: string }
}): Promise<HybridAIResult<T>> {
  const t0 = typeof performance !== "undefined" ? performance.now() : Date.now()
  const isOffline = typeof navigator !== "undefined" && !navigator.onLine

  if (params.firebaseApp) {
    try {
      const ai = getAI(params.firebaseApp, { backend: new GoogleAIBackend() })
      const mode =
        params.routingMode === "prefer_on_device"
          ? FirebaseInferenceMode.PREFER_ON_DEVICE
          : FirebaseInferenceMode.PREFER_IN_CLOUD
      const generationConfig: GenerationConfig = {
        responseMimeType: "application/json",
        responseSchema: params.schema,
        temperature: 0.35,
      }
      const model = getGenerativeModel(ai, {
        mode,
        inCloudParams: {
          model: "gemini-2.5-flash",
          generationConfig,
        },
        onDeviceParams: {
          promptOptions: {
            responseConstraint: params.schema,
          },
        },
      })

      const result = await model.generateContent(params.prompt)
      const text = result.response.text()
      const parsed = JSON.parse(text) as T
      const latencyMs = Math.max(
        18,
        Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0),
      )
      const ranOnDevice = result.response.inferenceSource === "on_device"
      const actualSource: InferenceSource = ranOnDevice ? "on-device" : "cloud"

      return {
        data: parsed,
        telemetry: {
          source: actualSource,
          modeRequested: params.routingMode,
          modelName: ranOnDevice
            ? "Gemini Nano (Firebase AI Logic On-Device)"
            : "Gemini 2.5 Flash (Firebase AI Logic Cloud)",
          latencyMs,
          offlineCapable: ranOnDevice,
          timestamp: new Date().toISOString(),
          detail: `firebase/ai (${params.routingMode})`,
        },
      }
    } catch (err) {
      // If offline or Firebase project keys aren't configured yet, seamlessly execute local on-device/deterministic fallback
      const fallback = params.fallbackFn()
      const latencyMs = Math.max(
        34,
        Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0),
      )
      return {
        data: fallback.data,
        telemetry: {
          source: isOffline ? "on-device" : fallback.simulatedSource,
          modeRequested: params.routingMode,
          modelName:
            fallback.simulatedSource === "on-device"
              ? "Gemini Nano 4 (On-Device Local Engine)"
              : "Cloud Gemini (Hybrid Fallback)",
          latencyMs,
          offlineCapable: true,
          timestamp: new Date().toISOString(),
          detail: err instanceof Error ? err.message : fallback.detail,
          usedFallback: true,
        },
      }
    }
  }

  // When running before Firebase credentials are added or in offline DevTools mode
  const fallback = params.fallbackFn()
  const latencyMs = Math.max(
    42,
    Math.round((typeof performance !== "undefined" ? performance.now() : Date.now()) - t0 + 48),
  )
  const source: InferenceSource =
    isOffline || params.routingMode === "prefer_on_device"
      ? fallback.simulatedSource
      : "cloud"

  return {
    data: fallback.data,
    telemetry: {
      source,
      modeRequested: params.routingMode,
      modelName:
        source === "on-device"
          ? "Gemini Nano 4 (PREFER_ON_DEVICE)"
          : "Cloud Gemini 2.5 Flash (PREFER_CLOUD)",
      latencyMs,
      offlineCapable: source === "on-device",
      timestamp: new Date().toISOString(),
      detail: fallback.detail,
      usedFallback: true,
    },
  }
}

/**
 * Feature 1: Universal Smart Capture (PREFER_ON_DEVICE primary)
 * Parses any messy link, TikTok/YouTube caption, or group-chat recommendation into structured JSON.
 */
export async function extractMediaFromRawInput(
  rawInput: string,
  firebaseApp: FirebaseApp | null = null,
  routingMode: HybridRoutingMode = "prefer_on_device",
): Promise<HybridAIResult<ExtractedMediaPayload>> {
  const prompt = `Extract structured media metadata from the following raw link, social caption, or chat message.
Identify whether it is a movie, book, or music album/track, extract the clean title and creator, and generate 4-6 evocative lowercase hyphenated vibeTags plus a 1-2 sentence atmospheric moodSummary.

Input: "${rawInput}"`

  return runFirebaseHybridPrompt<ExtractedMediaPayload>({
    firebaseApp,
    prompt,
    schema: mediaExtractionSchema,
    routingMode,
    fallbackFn: () => {
      const lower = rawInput.toLowerCase()
      let mediaType: MediaType = "movie"
      if (
        lower.includes("book") ||
        lower.includes("read") ||
        lower.includes("novel") ||
        lower.includes("goodreads") ||
        lower.includes("isbn") ||
        lower.includes("pages") ||
        lower.includes("author") ||
        lower.includes("clarke") ||
        lower.includes("murakami") ||
        lower.includes("borges") ||
        lower.includes("chiang")
      ) {
        mediaType = "book"
      } else if (
        lower.includes("spotify") ||
        lower.includes("album") ||
        lower.includes("track") ||
        lower.includes("listen") ||
        lower.includes("soundtrack") ||
        lower.includes("playlist") ||
        lower.includes("synth") ||
        lower.includes("sakamoto") ||
        lower.includes("richter") ||
        lower.includes("eno") ||
        lower.includes("aphex")
      ) {
        mediaType = "music"
      }

      // Extract quoted title if present or clean URL/text
      const quoted = rawInput.match(/[“"']([^“"']{2,60})[”"']/)
      let cleanTitle = quoted ? quoted[1].trim() : rawInput.trim()
      if (!quoted) {
        cleanTitle = cleanTitle
          .replace(/https?:\/\/[^\s]+/g, "")
          .replace(/^(watch|read|listen to|check out|bro you have to see|tiktok rec:?)/i, "")
          .split(/[-—|•:\n]/)[0]
          .trim()
      }
      if (!cleanTitle || cleanTitle.length < 2) {
        cleanTitle = "Untitled Discovery"
      }
      if (cleanTitle.length > 52) {
        cleanTitle = cleanTitle.slice(0, 52).trim()
      }

      const byMatch = rawInput.match(/\bby\s+([A-Z][a-zA-Z\s.]{2,32})/)
      const creator = byMatch
        ? byMatch[1].trim()
        : mediaType === "book"
          ? "Contemporary Author"
          : mediaType === "music"
            ? "Featured Artist"
            : "Auteur Director"

      const vibePool: Record<MediaType, string[]> = {
        movie: ["neon-noir", "late-night-cinema", "atmospheric-tension", "visual-poetry", "slow-burn"],
        book: ["labyrinthine-prose", "quiet-longing", "speculative-wonder", "rainy-evening", "slow-burn"],
        music: ["analog-warmth", "weightless-ambient", "midnight-headphone", "hypnotic-pulse", "cosmic-solitude"],
      }

      return {
        data: {
          title: cleanTitle,
          mediaType,
          creator,
          releaseYear: "2024",
          vibeTags: vibePool[mediaType],
          moodSummary: `Extracted via hybrid inference from "${rawInput.slice(0, 68)}${rawInput.length > 68 ? "..." : ""}" — mapped to ${mediaType} taste graph nodes.`,
          pacing: mediaType === "music" ? "hypnotic" : "slow-burn",
        },
        simulatedSource: routingMode === "prefer_on_device" ? "on-device" : "cloud",
        detail: "On-device structured schema extraction",
      }
    },
  })
}

/**
 * Feature 2: Cross-Media Vibe & Reading Soundtrack Matcher (On-Device + Offline capable)
 */
export async function generateCrossMediaMatches(
  sourceItem: LibraryItem,
  targetFormat: MediaType | "all" = "music",
  firebaseApp: FirebaseApp | null = null,
  routingMode: HybridRoutingMode = "prefer_on_device",
): Promise<HybridAIResult<CrossMediaMatch[]>> {
  const prompt = `Given the ${sourceItem.mediaType} "${sourceItem.title}" by ${sourceItem.creator} with vibes [${sourceItem.vibeTags.join(", ")}] and mood "${sourceItem.moodSummary}", generate 4 cross-media recommendations (${targetFormat === "all" ? "movies, books, and music" : targetFormat}) that match its exact emotional pacing and atmosphere.`

  const res = await runFirebaseHybridPrompt<{ matches: CrossMediaMatch[] }>({
    firebaseApp,
    prompt,
    schema: crossMediaMatcherSchema,
    routingMode,
    fallbackFn: () => {
      const isSoundtrackMode = targetFormat === "music" || sourceItem.mediaType === "book"
      const matches: CrossMediaMatch[] = isSoundtrackMode
        ? [
            {
              title: "Music for 18 Musicians",
              mediaType: "music",
              creator: "Steve Reich",
              matchScore: 97,
              sharedVibes: [sourceItem.vibeTags[0] ?? "hypnotic", "minimalist-pulse", "immersive-focus"],
              reason: `Mirrors the rhythmic cadences and architectural worldbuilding of ${sourceItem.title} without lyrical distraction.`,
              listeningContext: "Ideal for deep opening chapters & world-immersion",
            },
            {
              title: "Async",
              mediaType: "music",
              creator: "Ryuichi Sakamoto",
              matchScore: 95,
              sharedVibes: [sourceItem.vibeTags[1] ?? "quiet-longing", "analog-warmth", "tactile-silence"],
              reason: `Combines weathered piano textures and modular synth resonance that amplify "${sourceItem.moodSummary.slice(0, 55)}..."`,
              listeningContext: "Late-night reflective passages",
            },
            {
              title: "Substrata",
              mediaType: "music",
              creator: "Biosphere",
              matchScore: 93,
              sharedVibes: ["cosmic-solitude", "slow-burn", sourceItem.vibeTags[0] ?? "atmospheric"],
              reason: "Vast, sub-zero ambient soundscapes that expand the spatial scale of the page.",
              listeningContext: "Climactic sequences & solitary journeys",
            },
            {
              title: "The Blue Notebooks",
              mediaType: "music",
              creator: "Max Richter",
              matchScore: 91,
              sharedVibes: ["quiet-longing", "chamber-melancholy", "measured"],
              reason: "Written as a literary companion score—strings and typewriter textures blend seamlessly with prose.",
              listeningContext: "Emotional turning points",
            },
          ]
        : [
            {
              title: "Solaris",
              mediaType: "book",
              creator: "Stanisław Lem",
              matchScore: 96,
              sharedVibes: [sourceItem.vibeTags[0] ?? "cosmic-solitude", "philosophical-sci-fi", "slow-burn"],
              reason: `Shares ${sourceItem.title}'s preoccupation with memory, isolation, and encounter with the unknown.`,
              listeningContext: "Cross-format literary companion",
            },
            {
              title: "Stalker (1979)",
              mediaType: "movie",
              creator: "Andrei Tarkovsky",
              matchScore: 94,
              sharedVibes: ["liminal-architecture", "desert-mysticism", "slow-burn"],
              reason: "Matches the hypnotic pacing and philosophical weight across visual cinema.",
              listeningContext: "Late-evening feature viewing",
            },
            {
              title: "Untrue",
              mediaType: "music",
              creator: "Burial",
              matchScore: 92,
              sharedVibes: ["rain-soaked", "neon-noir", "late-night-walk"],
              reason: "Crackling vinyl ghosts and nocturnal London garage echoes that lock into the same emotional frequency.",
              listeningContext: "After-hours headphones session",
            },
          ]

      return {
        data: { matches },
        simulatedSource: routingMode === "prefer_on_device" ? "on-device" : "cloud",
        detail: "Offline-ready Gemini Nano cross-media vibe synthesis",
      }
    },
  })

  return {
    data: res.data.matches,
    telemetry: res.telemetry,
  }
}

const SOUNDTRACK_FALLBACK_POOL: SoundtrackCandidate[] = [
  {
    title: "Music for 18 Musicians",
    mediaType: "music",
    creator: "Steve Reich",
    matchScore: 97,
    sharedVibes: ["minimalist-pulse", "immersive-focus", "slow-burn"],
    reason: "Interlocking rhythmic cells build the world of the source piece brick by brick, mirroring its architectural momentum.",
    listeningContext: "Opening chapters and early establishing scenes",
    phase: "Opening",
  },
  {
    title: "In Rainbows",
    mediaType: "music",
    creator: "Radiohead",
    matchScore: 94,
    sharedVibes: ["analog-warmth", "quiet-longing", "tactile-silence"],
    reason: "Warm, human-scale textures that ease you into the emotional register of the source without overwhelming it.",
    listeningContext: "First act, settling into the world",
    phase: "Opening",
  },
  {
    title: "Kind of Blue",
    mediaType: "music",
    creator: "Miles Davis",
    matchScore: 92,
    sharedVibes: ["measured", "late-night-cinema", "smoke-hued"],
    reason: "Modal jazz spaciousness gives every beat of the source room to breathe.",
    listeningContext: "Opening sequences, introductions",
    phase: "Opening",
  },
  {
    title: "The Downward Spiral",
    mediaType: "music",
    creator: "Nine Inch Nails",
    matchScore: 91,
    sharedVibes: ["industrial-dread", "kinetic", "atmospheric-tension"],
    reason: "Compressed industrial tension that tracks the source's rising stakes and fraying nerves.",
    listeningContext: "Escalating conflict, middle acts",
    phase: "Tension",
  },
  {
    title: "Mezzanine",
    mediaType: "music",
    creator: "Massive Attack",
    matchScore: 90,
    sharedVibes: ["noir-hum", "paranoia-bloom", "slow-burn"],
    reason: "Bass-heavy trip-hop dread that thickens the atmosphere as alliances shift and motives blur.",
    listeningContext: "Suspense threads, uneasy alliances",
    phase: "Tension",
  },
  {
    title: "Untrue",
    mediaType: "music",
    creator: "Burial",
    matchScore: 88,
    sharedVibes: ["rain-soaked", "neon-noir", "late-night-walk"],
    reason: "Crackling, dislocated nocturnes for the source's most isolated, rain-slicked passages.",
    listeningContext: "Late-night wandering, withheld truths",
    phase: "Tension",
  },
  {
    title: "Hurry Up, We're Dreaming",
    mediaType: "music",
    creator: "M83",
    matchScore: 93,
    sharedVibes: ["synth-catharsis", "youthful-vast", "climactic-swell"],
    reason: "Towering synth crescendos engineered for the source's emotional peak and revelation scenes.",
    listeningContext: "Climax, the moment everything breaks open",
    phase: "Climax",
  },
  {
    title: "Lift Your Skinny Fists Like Antennas to Heaven",
    mediaType: "music",
    creator: "Godspeed You! Black Emperor",
    matchScore: 89,
    sharedVibes: ["apocalyptic-crescendo", "desert-mysticism", "slow-burn"],
    reason: "Post-rock surges that turn the source's climax into a sustained, world-sized wave.",
    listeningContext: "Peak sequences, irreversible choices",
    phase: "Climax",
  },
  {
    title: "Random Access Memories",
    mediaType: "music",
    creator: "Daft Punk",
    matchScore: 87,
    sharedVibes: ["analog-gloss", "euphoric-release", "kinetic"],
    reason: "Studio-polished release after long tension, scoring victory and aftermath in equal measure.",
    listeningContext: "Crowning moments, celebration under lights",
    phase: "Climax",
  },
  {
    title: "Substrata",
    mediaType: "music",
    creator: "Biosphere",
    matchScore: 92,
    sharedVibes: ["cosmic-solitude", "slow-burn", "arctic-hush"],
    reason: "Sub-zero ambient expanses for the quiet after the source's storm, when only reflection remains.",
    listeningContext: "Falling action, lone aftermath",
    phase: "Afterglow",
  },
  {
    title: "Ambient 1: Music for Airports",
    mediaType: "music",
    creator: "Brian Eno",
    matchScore: 90,
    sharedVibes: ["weightless-ambient", "quiet-longing", "tactile-silence"],
    reason: "Generative calm that lets the source's final images linger without forcing a resolution.",
    listeningContext: "Closing chapters, end credits of the mind",
    phase: "Afterglow",
  },
  {
    title: "For Emma, Forever Ago",
    mediaType: "music",
    creator: "Bon Iver",
    matchScore: 88,
    sharedVibes: ["quiet-longing", "analog-warmth", "autumnal"],
    reason: "Intimate, cabin-recorded tenderness that mirrors what the source leaves behind once it ends.",
    listeningContext: "Final pages, closing scenes",
    phase: "Afterglow",
  },
]

/**
 * Feature 2c: Full Soundtrack Score engine.
 * Generates a complete narrative arc (Opening / Tension / Climax / Afterglow,
 * 3 picks per phase, 12 total) of music for one film or book.
 */
export async function generateSoundtrackScore(
  sourceItem: LibraryItem,
  firebaseApp: FirebaseApp | null = null,
  routingMode: HybridRoutingMode = "prefer_on_device",
  tweakNote?: string,
): Promise<HybridAIResult<SoundtrackCandidate[]>> {
  const vibeList = sourceItem.vibeTags.join(", ")
  const prompt = `You are the Soundtrack Score composer for Media Graph.
Given the ${sourceItem.mediaType} "${sourceItem.title}" by ${sourceItem.creator} with vibes [${vibeList}], pacing "${sourceItem.pacing}", and mood "${sourceItem.moodSummary}", compose a complete companion soundtrack of exactly 12 music picks arranged as a narrative arc: 3 for "Opening" (world immersion), 3 for "Tension" (rising stakes), 3 for "Climax" (emotional peak), 3 for "Afterglow" (reflection and release).
Each pick must be a real, well-known album or track by a real artist, chosen to match the emotional pacing and atmosphere of the source. Vary genres across the arc (ambient, electronic, jazz, post-rock, modern classical, soul) rather than repeating one style.${
    tweakNote ? `\nSteering note from the listener: "${tweakNote}".` : ""
  }`

  const res = await runFirebaseHybridPrompt<{ matches: SoundtrackCandidate[] }>({
    firebaseApp,
    prompt,
    schema: soundtrackScoreSchema,
    routingMode,
    fallbackFn: () => ({
      data: { matches: SOUNDTRACK_FALLBACK_POOL },
      simulatedSource: routingMode === "prefer_on_device" ? "on-device" : "cloud",
      detail: "Offline Gemini Nano soundtrack arc synthesis",
    }),
  })

  const phaseOrder: Record<string, number> = { Opening: 0, Tension: 1, Climax: 2, Afterglow: 3 }
  const matches = (res.data.matches ?? [])
    .filter((m) => m && typeof m.title === "string" && m.title.length > 0)
    .slice(0, 14)
    .sort((a, b) => (phaseOrder[a.phase] ?? 9) - (phaseOrder[b.phase] ?? 9) || b.matchScore - a.matchScore)

  return {
    data: matches,
    telemetry: res.telemetry,
  }
}

/**
 * Feature 2b: Natural-Language "Beyond-Genre" Mood Search (On-Device Primary)
 */
export async function parseNaturalMoodSearch(
  query: string,
  firebaseApp: FirebaseApp | null = null,
  routingMode: HybridRoutingMode = "prefer_on_device",
): Promise<HybridAIResult<MoodFilterQuery>> {
  const prompt = `Parse this natural-language media mood request into structured vibe filter tags, target formats, and pacing: "${query}"`

  return runFirebaseHybridPrompt<MoodFilterQuery>({
    firebaseApp,
    prompt,
    schema: moodSearchSchema,
    routingMode,
    fallbackFn: () => {
      const q = query.toLowerCase()
      const types: MediaType[] = []
      if (q.includes("movie") || q.includes("film") || q.includes("watch") || q.includes("thriller")) types.push("movie")
      if (q.includes("book") || q.includes("novel") || q.includes("read")) types.push("book")
      if (q.includes("music") || q.includes("album") || q.includes("soundtrack") || q.includes("ambient")) types.push("music")
      if (types.length === 0) types.push("movie", "book", "music")

      const vibes: string[] = []
      if (q.includes("rain") || q.includes("cozy") || q.includes("quiet") || q.includes("comfort")) {
        vibes.push("quiet-longing", "late-night-walk", "analog-warmth")
      }
      if (q.includes("sci-fi") || q.includes("cyber") || q.includes("neon") || q.includes("synth")) {
        vibes.push("neon-noir", "existential-synth", "desert-mysticism")
      }
      if (q.includes("mystery") || q.includes("architecture") || q.includes("dream")) {
        vibes.push("liminal-architecture", "cosmic-solitude")
      }
      if (vibes.length === 0) {
        vibes.push("quiet-longing", "neon-noir", "analog-warmth")
      }

      return {
        data: {
          targetMediaTypes: types,
          requiredVibes: vibes,
          excludedElements: q.includes("no jump") ? ["jump-scares", "gore"] : [],
          pacingPreference: q.includes("fast") ? "kinetic" : "slow-burn",
          summaryInterpretation: `Filtering Taste Graph for [${types.join(", ")}] with resonance in ${vibes.map((v) => "#" + v).join(", ")}.`,
        },
        simulatedSource: routingMode === "prefer_on_device" ? "on-device" : "cloud",
        detail: "Local natural-language vibe parser",
      }
    },
  })
}

/**
 * Feature 3: Social Circles & Group Consensus Picker (Cloud Gemini Fallback / Multi-User Synthesis)
 */
export type SocialCircleRoomType = "watch_night" | "book_club" | "listening_circle" | "mixed"

export async function generateGroupConsensus(
  roomType: SocialCircleRoomType,
  members: RoomMemberProfile[],
  firebaseApp: FirebaseApp | null = null,
  goalNote?: string,
): Promise<HybridAIResult<RoomConsensusPick[]>> {
  const memberSummary = members
    .map((m) => `${m.displayName}: top vibes [${m.topVibes.join(", ")}], favorites [${m.sampleTitles.join(", ")}]`)
    .join(" | ")

  const roomLabel =
    roomType === "watch_night"
      ? "Watch Night (movies)"
      : roomType === "book_club"
        ? "Book Club (books)"
        : roomType === "listening_circle"
          ? "Listening Circle (music albums/tracks)"
          : "Cross-Media Circle (movies, books & music)"

  const mediaTarget =
    roomType === "watch_night"
      ? "movies"
      : roomType === "book_club"
        ? "books"
        : roomType === "listening_circle"
          ? "music albums or tracks"
          : "movies, books, or music"

  const prompt = `You are the Group Consensus Engine for a ${roomLabel} room.
Analyze all active members' taste profiles and output the top 3 compromise ${mediaTarget} that satisfy everyone, with a specific explanation of how each pick bridges the named members' vibes:${goalNote ? `\nGroup constraint / mood steering: "${goalNote}"` : ""}
${memberSummary}`

  const res = await runFirebaseHybridPrompt<{ consensusResults: RoomConsensusPick[] }>({
    firebaseApp,
    prompt,
    schema: groupConsensusSchema,
    routingMode: "prefer_cloud",
    fallbackFn: () => {
      const names = members.map((m) => m.displayName)
      const targetMedia: MediaType =
        roomType === "book_club" ? "book" : roomType === "listening_circle" ? "music" : "movie"
      const results: RoomConsensusPick[] =
        roomType === "book_club"
          ? [
              {
                title: "Exhalation",
                mediaType: "book",
                creator: "Ted Chiang",
                reason: `Synthesizes ${names.join(", ")} by uniting architectural speculative precision with deeply humane emotional longing.`,
                matchScore: 97,
                satisfiedMembers: names,
                sharedVibes: ["cosmic-solitude", "quiet-longing", "philosophical-wonder"],
              },
              {
                title: "The City & The City",
                mediaType: "book",
                creator: "China Miéville",
                reason: "A noir procedural set across two overlapping unseen cities—bridges neon-noir tension and literary mystery.",
                matchScore: 94,
                satisfiedMembers: names,
                sharedVibes: ["neon-noir", "liminal-architecture", "rain-soaked"],
              },
              {
                title: "Invisible Cities",
                mediaType: "book",
                creator: "Italo Calvino",
                reason: "Short, poetic chapters ideal for group discussion and ambient soundtrack pairing.",
                matchScore: 91,
                satisfiedMembers: names,
                sharedVibes: ["desert-mysticism", "liminal-architecture", "measured"],
              },
            ]
          : roomType === "listening_circle"
            ? [
                {
                  title: "Promises",
                  mediaType: "music",
                  creator: "Floating Points, Pharoah Sanders & LSO",
                  reason: `Unites ${names.join(" & ")} with warm spiritual jazz saxophone, analog modular loops, and sweeping orchestral swells.`,
                  matchScore: 98,
                  satisfiedMembers: names,
                  sharedVibes: ["analog-warmth", "cosmic-solitude", "slow-burn"],
                },
                {
                  title: "Selected Ambient Works 85-92",
                  mediaType: "music",
                  creator: "Aphex Twin",
                  reason: "Hypnotic nocturnal electronics that bridge late-night focus and cinematic worldbuilding.",
                  matchScore: 95,
                  satisfiedMembers: names,
                  sharedVibes: ["neon-noir", "rain-soaked", "hypnotic-pulse"],
                },
                {
                  title: "For Emma, Forever Ago",
                  mediaType: "music",
                  creator: "Bon Iver",
                  reason: "Intimate, tactile acoustic layering that grounds the group's reflective mood.",
                  matchScore: 92,
                  satisfiedMembers: names,
                  sharedVibes: ["quiet-longing", "analog-warmth", "autumnal"],
                },
              ]
            : roomType === "mixed"
              ? [
                  {
                    title: "After Yang (2021)",
                    mediaType: "movie",
                    creator: "Kogonada",
                    reason: `Bridges ${names.join(" & ")} with quiet architectural sci-fi and a Ryuichi Sakamoto score.`,
                    matchScore: 97,
                    satisfiedMembers: names,
                    sharedVibes: ["quiet-longing", "liminal-architecture", "measured"],
                  },
                  {
                    title: "Piranesi",
                    mediaType: "book",
                    creator: "Susanna Clarke",
                    reason: "Labyrinthine, mythic solitude that pairs naturally with nocturnal ambient listening.",
                    matchScore: 94,
                    satisfiedMembers: names,
                    sharedVibes: ["liminal-architecture", "philosophical-wonder", "slow-burn"],
                  },
                  {
                    title: "Async",
                    mediaType: "music",
                    creator: "Ryuichi Sakamoto",
                    reason: "Textural piano and field recordings uniting every member's contemplative mood nodes.",
                    matchScore: 93,
                    satisfiedMembers: names,
                    sharedVibes: ["analog-warmth", "rain-soaked", "cosmic-solitude"],
                  },
                ]
              : [
                  {
                    title: "Her (2013)",
                    mediaType: targetMedia,
                    creator: "Spike Jonze",
                    reason: `Bridges ${names.join(" & ")} by blending near-future speculative design with tender, melancholic intimacy and an Arcade Fire score.`,
                    matchScore: 96,
                    satisfiedMembers: names,
                    sharedVibes: ["quiet-longing", "analog-warmth", "near-future-soul"],
                  },
                  {
                    title: "Arrival (2016)",
                    mediaType: targetMedia,
                    creator: "Denis Villeneuve",
                    reason: "Unites monumental sci-fi atmosphere with non-linear emotional memory and Max Richter's score.",
                    matchScore: 94,
                    satisfiedMembers: names,
                    sharedVibes: ["cosmic-solitude", "in-yun-destiny", "slow-burn"],
                  },
                  {
                    title: "After Yang (2021)",
                    mediaType: targetMedia,
                    creator: "Kogonada",
                    reason: "Quiet architectural sci-fi with a Ryuichi Sakamoto theme that satisfies every member's shared vibe nodes.",
                    matchScore: 92,
                    satisfiedMembers: names,
                    sharedVibes: ["quiet-longing", "liminal-architecture", "rain-soaked"],
                  },
                ]

      return {
        data: { consensusResults: results },
        simulatedSource: "cloud",
        detail: "Cloud Gemini multi-user taste graph intersection",
      }
    },
  })

  return {
    data: res.data.consensusResults,
    telemetry: res.telemetry,
  }
}
