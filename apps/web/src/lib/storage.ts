import type { HybridRoutingMode, LibraryItem, MediaType } from "@media-graph/shared"

export const STORAGE_KEYS = {
  LIBRARY: "mediagraph_library_v1",
  PLAYLISTS: "mediagraph_playlists_v1",
  CIRCLES: "mediagraph_circles_v1",
  CONFIG: "mediagraph_config_v1",
} as const

export interface AppConfig {
  defaultRoutingMode: HybridRoutingMode
  preferredFormats: MediaType[]
  autoplaySpheres: boolean
}

export const DEFAULT_APP_CONFIG: AppConfig = {
  defaultRoutingMode: "prefer_on_device",
  preferredFormats: ["movie", "book", "music"],
  autoplaySpheres: true,
}

export function readStorageJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function writeStorageJson<T>(key: string, value: T): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Ignore storage quota errors
  }
}

export function clearMediaGraphStorage(): void {
  if (typeof window === "undefined") return
  Object.values(STORAGE_KEYS).forEach((key) => {
    window.localStorage.removeItem(key)
  })
}

export function saveLibraryItemIfNew(item: LibraryItem): LibraryItem[] {
  const existing = readStorageJson<LibraryItem[]>(STORAGE_KEYS.LIBRARY, [])
  if (existing.some((x) => x.title.toLowerCase() === item.title.toLowerCase())) {
    return existing
  }
  const next = [item, ...existing]
  writeStorageJson(STORAGE_KEYS.LIBRARY, next)
  return next
}
