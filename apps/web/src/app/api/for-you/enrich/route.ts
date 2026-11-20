import { NextResponse } from "next/server"
import { enrichPicksBatch, type CuratedPickInput } from "@/lib/forYouEnricher"

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      picks?: CuratedPickInput[]
      connectedPlatforms?: string[]
      source?: "on-device-nano" | "local-graph"
    }

    const picks = Array.isArray(body.picks) ? body.picks : []
    if (picks.length === 0) {
      return NextResponse.json({ error: "No picks provided to enrich" }, { status: 400 })
    }

    const enriched = await enrichPicksBatch(picks, body.connectedPlatforms ?? [])

    return NextResponse.json({
      source: body.source ?? "on-device-nano",
      generatedAt: Date.now(),
      items: enriched,
    })
  } catch {
    return NextResponse.json({ error: "Failed to enrich picks" }, { status: 500 })
  }
}
