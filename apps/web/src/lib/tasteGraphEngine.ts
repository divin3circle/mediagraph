import { humanVibeTags, type LibraryItem, type TasteEdge } from "@media-graph/shared"
import { cosineSimilarity } from "./embeddings"
import { enrichAndCacheCatalogItem, getCatalogRecord } from "./catalog"
import type { ForYouRecommendation } from "@/mock/forYouData"

export interface SemanticEdge extends TasteEdge {
  similarity: number
}

export interface GhostGraphNode {
  id: string
  rec: ForYouRecommendation
  attachTo: Array<{ itemId: string; similarity: number }>
}

export interface GraphPoint {
  x: number
  y: number
}

const EDGE_SIMILARITY_FLOOR = 0.6
const EDGE_TAG_ASSIST_FLOOR = 0.5
const MAX_EDGES_PER_NODE = 4
const GHOST_LIMIT = 8
const GHOST_ATTACH_FLOOR = 0.42

/**
 * Resolves a 768-dim embedding for every library item, reading the shared
 * catalog cache first and enriching + embedding (with deterministic offline
 * fallback vectors) only for items the catalog has never seen.
 */
export async function ensureLibraryEmbeddings(
  items: LibraryItem[],
  onProgress?: (done: number, total: number) => void,
): Promise<Map<string, number[]>> {
  const map = new Map<string, number[]>()
  const queue = [...items]
  const total = items.length
  let done = 0
  const workers = Array.from({ length: 4 }, async () => {
    while (queue.length > 0) {
      const item = queue.shift()
      if (!item) break
      try {
        const cached = item.canonicalId ? await getCatalogRecord(item.canonicalId) : null
        if (cached && cached.embedding.length > 0) {
          map.set(item.id, cached.embedding)
          continue
        }
        const record = await enrichAndCacheCatalogItem(item)
        if (record.embedding.length > 0) map.set(item.id, record.embedding)
      } catch {
        // Item joins the graph without semantic edges this pass
      } finally {
        done += 1
        onProgress?.(done, total)
      }
    }
  })
  await Promise.all(workers)
  return map
}

/**
 * Semantic taste edges: cosine similarity over item embeddings, assisted by
 * human (non-mechanical) vibe tag overlap, capped per node to avoid hairballs.
 */
export function buildSemanticEdges(
  items: LibraryItem[],
  embeddings: Map<string, number[]>,
): SemanticEdge[] {
  const candidates: SemanticEdge[] = []
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i]
      const b = items[j]
      const va = embeddings.get(a.id)
      const vb = embeddings.get(b.id)
      if (!va || !vb) continue
      const similarity = cosineSimilarity(va, vb)
      const bTags = new Set(humanVibeTags(b.vibeTags).map((t) => t.toLowerCase()))
      const shared = humanVibeTags(a.vibeTags).filter((t) =>
        bTags.has(t.toLowerCase()),
      )
      const keep =
        similarity >= EDGE_SIMILARITY_FLOOR ||
        (similarity >= EDGE_TAG_ASSIST_FLOOR && shared.length > 0)
      if (!keep) continue
      const crossMediaBonus = a.mediaType !== b.mediaType ? 1.15 : 1
      candidates.push({
        id: `${a.id}__${b.id}`,
        sourceId: a.id,
        targetId: b.id,
        sharedVibes: shared,
        similarity: Number(similarity.toFixed(3)),
        weight: Number((similarity * crossMediaBonus + shared.length * 0.03).toFixed(3)),
      })
    }
  }
  candidates.sort((x, y) => y.weight - x.weight)
  const perNode = new Map<string, number>()
  const edges: SemanticEdge[] = []
  for (const edge of candidates) {
    const sCount = perNode.get(edge.sourceId) ?? 0
    const tCount = perNode.get(edge.targetId) ?? 0
    if (sCount >= MAX_EDGES_PER_NODE && tCount >= MAX_EDGES_PER_NODE) continue
    perNode.set(edge.sourceId, sCount + 1)
    perNode.set(edge.targetId, tCount + 1)
    edges.push(edge)
  }
  return edges
}

/**
 * Turns current For You recommendations into ghost graph nodes, each attached
 * to the library items it is most semantically related to.
 */
export async function buildGhostNodes(
  recs: ForYouRecommendation[],
  library: LibraryItem[],
  libraryEmbeddings: Map<string, number[]>,
): Promise<GhostGraphNode[]> {
  const existing = new Set(library.map((i) => i.title.toLowerCase().trim()))
  const ghosts: GhostGraphNode[] = []
  for (const rec of recs) {
    if (ghosts.length >= GHOST_LIMIT) break
    if (!rec.title || existing.has(rec.title.toLowerCase().trim())) continue
    try {
      const record = await enrichAndCacheCatalogItem({
        title: rec.title,
        creator: rec.creatorName,
        mediaType: rec.mediaType,
        vibeTags: [rec.eyebrow.toLowerCase(), "for-you"],
        moodSummary: rec.synopsis || rec.matchReason,
        pacing: "measured",
        canonicalId: rec.id,
        coverUrl: rec.heroImage,
      })
      if (record.embedding.length === 0) continue
      const scored = library
        .map((item) => ({
          itemId: item.id,
          similarity: cosineSimilarity(record.embedding, libraryEmbeddings.get(item.id) ?? []),
        }))
        .filter((s) => s.similarity > 0)
        .sort((a, b) => b.similarity - a.similarity)
      const strong = scored.filter((s) => s.similarity >= GHOST_ATTACH_FLOOR).slice(0, 2)
      const attachTo = strong.length > 0 ? strong : scored.slice(0, 1)
      if (attachTo.length === 0) continue
      ghosts.push({ id: `ghost-${rec.id}`, rec, attachTo })
    } catch {
      // Skip this recommendation when embedding is unavailable
    }
  }
  return ghosts
}

function hashSeed(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  }
  return Math.abs(h)
}

/**
 * Deterministic force-directed layout in percentage coordinates: nodes repel,
 * edges act as springs, light gravity keeps the cluster centered. Seeded by
 * node ids so the map is stable between renders.
 */
export function layoutTasteGraph(
  nodeIds: string[],
  edges: Array<Pick<TasteEdge, "sourceId" | "targetId" | "weight">>,
  iterations = 160,
): Map<string, GraphPoint> {
  const positions = new Map<string, { x: number; y: number; vx: number; vy: number }>()
  const count = Math.max(1, nodeIds.length)
  nodeIds.forEach((id, idx) => {
    const angle = (idx / count) * Math.PI * 2 - Math.PI / 2
    const jitter = ((hashSeed(id) % 100) / 100 - 0.5) * 12
    positions.set(id, {
      x: 50 + Math.cos(angle) * (30 + jitter),
      y: 50 + Math.sin(angle) * (27 + jitter),
      vx: 0,
      vy: 0,
    })
  })
  const idSet = new Set(nodeIds)
  const links = edges.filter((e) => idSet.has(e.sourceId) && idSet.has(e.targetId))
  const REPULSION = 260
  const SPRING = 0.04
  const REST = 21
  const GRAVITY = 0.02

  for (let step = 0; step < iterations; step++) {
    const cool = 1 - step / iterations
    for (let i = 0; i < nodeIds.length; i++) {
      for (let j = i + 1; j < nodeIds.length; j++) {
        const a = positions.get(nodeIds[i])
        const b = positions.get(nodeIds[j])
        if (!a || !b) continue
        let dx = a.x - b.x
        let dy = a.y - b.y
        let distSq = dx * dx + dy * dy
        if (distSq < 0.01) {
          dx = 0.1
          dy = 0.1
          distSq = 0.02
        }
        const dist = Math.sqrt(distSq)
        const force = (REPULSION / distSq) * cool
        const fx = (dx / dist) * force
        const fy = (dy / dist) * force
        a.vx += fx
        a.vy += fy
        b.vx -= fx
        b.vy -= fy
      }
    }
    for (const link of links) {
      const a = positions.get(link.sourceId)
      const b = positions.get(link.targetId)
      if (!a || !b) continue
      const dx = b.x - a.x
      const dy = b.y - a.y
      const dist = Math.max(0.1, Math.hypot(dx, dy))
      const force = SPRING * (dist - REST) * Math.min(1.6, link.weight + 0.5) * cool
      const fx = (dx / dist) * force
      const fy = (dy / dist) * force
      a.vx += fx
      a.vy += fy
      b.vx -= fx
      b.vy -= fy
    }
    for (const id of nodeIds) {
      const p = positions.get(id)
      if (!p) continue
      p.vx += (50 - p.x) * GRAVITY * cool
      p.vy += (50 - p.y) * GRAVITY * cool
      p.vx *= 0.82
      p.vy *= 0.82
      p.x = Math.min(92, Math.max(8, p.x + p.vx))
      p.y = Math.min(88, Math.max(12, p.y + p.vy))
    }
  }

  const out = new Map<string, GraphPoint>()
  for (const id of nodeIds) {
    const p = positions.get(id)
    if (p) out.set(id, { x: Number(p.x.toFixed(2)), y: Number(p.y.toFixed(2)) })
  }
  return out
}
