import type { CuratedPickInput, SeedInput } from "./forYouEnricher"

interface NanoSession {
  prompt: (input: string) => Promise<string>
  destroy?: () => void
}

interface NanoLanguageModelGlobal {
  availability?: () => Promise<"available" | "downloadable" | "downloading" | "unavailable">
  create?: (opts?: { systemPrompt?: string }) => Promise<NanoSession>
}

interface LegacyWindowAi {
  languageModel?: {
    capabilities?: () => Promise<{ available: "readily" | "after-download" | "no" }>
    create?: (opts?: { systemPrompt?: string }) => Promise<NanoSession>
  }
}

export async function isGeminiNanoReady(): Promise<boolean> {
  if (typeof window === "undefined") return false
  const win = window as unknown as {
    LanguageModel?: NanoLanguageModelGlobal
    ai?: LegacyWindowAi
  }

  try {
    if (win.LanguageModel?.availability && win.LanguageModel?.create) {
      const status = await win.LanguageModel.availability()
      return status === "available"
    }
    if (win.ai?.languageModel?.capabilities && win.ai.languageModel.create) {
      const caps = await win.ai.languageModel.capabilities()
      return caps.available === "readily"
    }
  } catch {
    return false
  }
  return false
}

export async function curateWithGeminiNano(params: {
  seeds: SeedInput[]
  connectedPlatforms: string[]
  excludeTitles: string[]
}): Promise<CuratedPickInput[] | null> {
  if (typeof window === "undefined") return null
  const ready = await isGeminiNanoReady()
  if (!ready) return null

  const win = window as unknown as {
    LanguageModel?: NanoLanguageModelGlobal
    ai?: LegacyWindowAi
  }

  let session: NanoSession | null = null
  try {
    const factory = win.LanguageModel?.create
      ? win.LanguageModel.create.bind(win.LanguageModel)
      : win.ai?.languageModel?.create?.bind(win.ai.languageModel)
    if (!factory) return null

    session = await factory({
      systemPrompt:
        "You are Media Graph's cross-media curator. Return ONLY a valid JSON array of 9 recommendations (3 movie, 3 book, 3 music) with no markdown fences.",
    })

    const seedText =
      params.seeds.map((s) => `${s.title} (${s.mediaType})`).join(", ") ||
      "Blade Runner 2049 (movie), In Rainbows (music)"
    const excludeText =
      params.excludeTitles.length > 0
        ? ` Exclude: ${params.excludeTitles.slice(0, 25).join(", ")}.`
        : ""

    const raw = await session.prompt(
      `Seeds: ${seedText}. Platforms: ${params.connectedPlatforms.join(", ") || "any"}.${excludeText}
Return JSON array of 9 objects with keys: mediaType ("movie"|"book"|"music"), title, creator, eyebrow, synopsis, matchReason, aiMatchPercent (88-98), listHeading, listItems (3 strings).`,
    )

    const cleaned = raw.replace(/```json|```/g, "").trim()
    const parsed = JSON.parse(cleaned) as CuratedPickInput[]
    if (!Array.isArray(parsed) || parsed.length < 3) return null
    return parsed.slice(0, 9)
  } catch {
    return null
  } finally {
    try {
      session?.destroy?.()
    } catch {}
  }
}

/**
 * One-sentence AI explanation of the connection between two library items,
 * generated on-device. Returns null when Gemini Nano is unavailable so the
 * caller can fall back to a template.
 */
export async function generateBridgeNote(params: {
  aTitle: string
  aCreator: string
  aType: string
  bTitle: string
  bCreator: string
  bType: string
  sharedVibes: string[]
}): Promise<string | null> {
  if (typeof window === "undefined") return null
  const ready = await isGeminiNanoReady()
  if (!ready) return null

  const win = window as unknown as {
    LanguageModel?: NanoLanguageModelGlobal
    ai?: LegacyWindowAi
  }

  let session: NanoSession | null = null
  try {
    const factory = win.LanguageModel?.create
      ? win.LanguageModel.create.bind(win.LanguageModel)
      : win.ai?.languageModel?.create?.bind(win.ai.languageModel)
    if (!factory) return null

    session = await factory({
      systemPrompt:
        "You explain the hidden connection between two works of film, literature, or music in one evocative sentence of at most 18 words. No preamble, no quotes, no lists.",
    })

    const raw = await session.prompt(
      `"${params.aTitle}" (${params.aType} by ${params.aCreator}) and "${params.bTitle}" (${params.bType} by ${params.bCreator}). Shared moods: ${params.sharedVibes.join(", ") || "atmospheric similarity"}. Explain their connection in one sentence.`,
    )
    const clean = raw.replace(/```/g, "").trim().replace(/^["']+|["']+$/g, "")
    if (!clean) return null
    return clean.length > 160 ? `${clean.slice(0, 157).trim()}...` : clean
  } catch {
    return null
  } finally {
    try {
      session?.destroy?.()
    } catch {}
  }
}
