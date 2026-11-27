import type { LibraryItem, TasteEdge } from "./types"

/**
 * Tags that describe how an item was captured rather than its atmosphere.
 * They must never create taste connections.
 */
const MECHANICAL_VIBE_TAGS = new Set([
  "quick-capture",
  "onboarding-seed",
  "for-you",
  "circle-consensus",
  "imported",
  "movie",
  "book",
  "music",
  "tv show",
  "track",
  "album",
  "artist",
])

export function humanVibeTags(tags: string[]): string[] {
  return tags.filter((t) => !MECHANICAL_VIBE_TAGS.has(t.toLowerCase().trim()))
}

/**
 * Computes cross-media and same-media Taste Edges based on shared vibeTags and pacing resonance.
 */
export function buildTasteEdges(items: LibraryItem[]): TasteEdge[] {
  const edges: TasteEdge[] = []
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i]
      const b = items[j]
      const setB = new Set(humanVibeTags(b.vibeTags).map((t) => t.toLowerCase()))
      const shared = humanVibeTags(a.vibeTags).filter((t) => setB.has(t.toLowerCase()))
      if (
        shared.length > 0 &&
        a.pacing &&
        b.pacing &&
        a.pacing === b.pacing &&
        !shared.includes(a.pacing)
      ) {
        shared.push(a.pacing)
      }
      if (shared.length > 0) {
        const crossMediaBonus = a.mediaType !== b.mediaType ? 1.35 : 1.0
        edges.push({
          id: `${a.id}__${b.id}`,
          sourceId: a.id,
          targetId: b.id,
          sharedVibes: shared,
          weight: Number((shared.length * crossMediaBonus).toFixed(2)),
        })
      }
    }
  }
  return edges.sort((x, y) => y.weight - x.weight)
}

/**
 * Computes top vibe clusters across a library of items.
 */
export function computeTopVibes(items: LibraryItem[], limit = 10): Array<{ tag: string; count: number; formats: string[] }> {
  const map = new Map<string, { count: number; formats: Set<string> }>()
  for (const item of items) {
    for (const rawTag of item.vibeTags) {
      const tag = rawTag.toLowerCase().trim()
      if (!tag) continue
      const entry = map.get(tag) ?? { count: 0, formats: new Set<string>() }
      entry.count += 1
      entry.formats.add(item.mediaType)
      map.set(tag, entry)
    }
  }
  return Array.from(map.entries())
    .map(([tag, v]) => ({ tag, count: v.count, formats: Array.from(v.formats) }))
    .sort((a, b) => b.formats.length - a.formats.length || b.count - a.count)
    .slice(0, limit)
}
