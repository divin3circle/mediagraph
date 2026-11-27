import { Schema } from "firebase/ai"

/**
 * Structured JSON Schema for Feature 1: Universal Smart Capture (On-Device Primary)
 */
export const mediaExtractionSchema = Schema.object({
  properties: {
    title: Schema.string({ description: "Clean canonical title of the movie, book, or music album/track" }),
    mediaType: Schema.enumString({
      enum: ["movie", "book", "music"],
      description: "Primary media format",
    }),
    creator: Schema.string({ description: "Director, author, or recording artist" }),
    releaseYear: Schema.string({ description: "4-digit release or publication year if known" }),
    vibeTags: Schema.array({
      items: Schema.string(),
      description: "4 to 6 evocative aesthetic, emotional, or atmospheric vibe tags (lowercase, hyphenated)",
    }),
    moodSummary: Schema.string({
      description: "1-2 sentence atmospheric summary of the work's emotional tone and texture",
    }),
    pacing: Schema.enumString({
      enum: ["slow-burn", "measured", "kinetic", "hypnotic"],
      description: "Rhythmic pacing of the experience",
    }),
  },
})

/**
 * Structured JSON Schema for Feature 2: Cross-Media Vibe & Reading Soundtrack Matcher
 */
export const crossMediaMatcherSchema = Schema.object({
  properties: {
    matches: Schema.array({
      items: Schema.object({
        properties: {
          title: Schema.string({ description: "Title of the recommended album, soundtrack, book, or film" }),
          mediaType: Schema.enumString({ enum: ["movie", "book", "music"] }),
          creator: Schema.string({ description: "Artist, composer, author, or director" }),
          matchScore: Schema.number({ description: "Vibe resonance score from 80 to 99" }),
          sharedVibes: Schema.array({ items: Schema.string() }),
          reason: Schema.string({ description: "Why this pairing matches the emotional pacing and atmosphere" }),
          listeningContext: Schema.string({ description: "Ideal chapter, scene, or mood moment for this pairing" }),
        },
      }),
    }),
  },
})

/**
 * Structured JSON Schema for the Soundtrack Score engine:
 * a full narrative arc of at least 10 music picks for one film or book.
 */
export const soundtrackScoreSchema = Schema.object({
  properties: {
    matches: Schema.array({
      items: Schema.object({
        properties: {
          title: Schema.string({ description: "Album or track title" }),
          mediaType: Schema.enumString({ enum: ["music"] }),
          creator: Schema.string({ description: "Artist, composer, or ensemble" }),
          matchScore: Schema.number({ description: "Vibe resonance score from 80 to 99" }),
          sharedVibes: Schema.array({ items: Schema.string() }),
          reason: Schema.string({ description: "Why this music matches the emotional pacing and atmosphere" }),
          listeningContext: Schema.string({ description: "Ideal chapter, scene, or mood moment for this pairing" }),
          phase: Schema.enumString({
            enum: ["Opening", "Tension", "Climax", "Afterglow"],
            description: "Narrative arc position this pick scores",
          }),
        },
      }),
    }),
  },
})

/**
 * Structured JSON Schema for Feature 2b: Natural Language Beyond-Genre Mood Search
 */
export const moodSearchSchema = Schema.object({
  properties: {
    targetMediaTypes: Schema.array({
      items: Schema.enumString({ enum: ["movie", "book", "music"] }),
    }),
    requiredVibes: Schema.array({ items: Schema.string() }),
    excludedElements: Schema.array({ items: Schema.string() }),
    pacingPreference: Schema.string(),
    summaryInterpretation: Schema.string(),
  },
})

/**
 * Structured JSON Schema for Feature 3: Social Circles & Group Consensus Picker (Cloud Fallback)
 */
export const groupConsensusSchema = Schema.object({
  properties: {
    consensusResults: Schema.array({
      items: Schema.object({
        properties: {
          title: Schema.string(),
          mediaType: Schema.enumString({ enum: ["movie", "book", "music"] }),
          creator: Schema.string(),
          reason: Schema.string({
            description: "Explanation of how this pick bridges the specific taste profiles of the room members",
          }),
          matchScore: Schema.number({ description: "Group harmony score between 85 and 99" }),
          satisfiedMembers: Schema.array({ items: Schema.string() }),
          sharedVibes: Schema.array({ items: Schema.string() }),
        },
      }),
    }),
  },
})
