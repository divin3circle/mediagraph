import type { HybridRoutingMode } from "@media-graph/shared"
import type { ForYouRecommendation } from "@/mock/forYouData"
import {
  appendForYouHistory,
  getForYouHistory,
  saveCachedForYou,
  type ForYouCacheBundle,
  type ForYouSource,
} from "./forYouCache"
import { consumeQuotaOp, newOperationId } from "./dailyQuota"
import type { SeedInput } from "./forYouEnricher"
import { curateWithGeminiNano } from "./onDeviceNano"

export interface GenerateForYouParams {
  uid: string
  seedHash: string
  seeds: SeedInput[]
  connectedPlatforms: string[]
  plan?: "explorer" | "pro" | "group"
  routingMode?: HybridRoutingMode
  forceCloud?: boolean
}

export async function generateForYouBundle(
  params: GenerateForYouParams,
): Promise<ForYouCacheBundle> {
  const history = await getForYouHistory(params.uid)
  const excludeTitles = history.map((h) => h.title)
  const isFirstGeneration = history.length === 0

  const isProTier = params.plan === "pro" || params.plan === "group"
  const useCloudTier =
    params.forceCloud || isFirstGeneration || isProTier

  let result: {
    source: ForYouSource
    generatedAt: number
    items: ForYouRecommendation[]
  } | null = null

  if (useCloudTier) {
    await consumeQuotaOp(params.uid, newOperationId())
    const res = await fetch("/api/for-you", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        seeds: params.seeds,
        connectedPlatforms: params.connectedPlatforms,
        excludeTitles,
        mode: "cloud",
      }),
    })
    if (res.ok) {
      result = (await res.json()) as {
        source: ForYouSource
        generatedAt: number
        items: ForYouRecommendation[]
      }
    }
  } else {
    // Tier 2: On-Device Gemini Nano (Chrome Built-in AI)
    const nanoPicks = await curateWithGeminiNano({
      seeds: params.seeds,
      connectedPlatforms: params.connectedPlatforms,
      excludeTitles,
    })

    if (nanoPicks && nanoPicks.length > 0) {
      const enrichRes = await fetch("/api/for-you/enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          picks: nanoPicks,
          connectedPlatforms: params.connectedPlatforms,
          source: "on-device-nano",
        }),
      })
      if (enrichRes.ok) {
        result = (await enrichRes.json()) as {
          source: ForYouSource
          generatedAt: number
          items: ForYouRecommendation[]
        }
      }
    }

    // Tier 3: Local Taste Graph (embedding similarity + live TMDB/iTunes/OpenLibrary, $0 LLM cost)
    if (!result) {
      const localRes = await fetch("/api/for-you", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seeds: params.seeds,
          connectedPlatforms: params.connectedPlatforms,
          excludeTitles,
          mode: "local-fallback",
        }),
      })
      if (localRes.ok) {
        result = (await localRes.json()) as {
          source: ForYouSource
          generatedAt: number
          items: ForYouRecommendation[]
        }
      }
    }
  }

  if (!result || !result.items || result.items.length === 0) {
    throw new Error("Could not curate For You recommendations")
  }

  const bundle: ForYouCacheBundle = {
    uid: params.uid,
    seedHash: params.seedHash,
    items: result.items,
    source: result.source,
    generatedAt: result.generatedAt,
  }

  await Promise.all([
    saveCachedForYou(bundle),
    appendForYouHistory(params.uid, bundle.items, bundle.generatedAt),
  ])

  return bundle
}
