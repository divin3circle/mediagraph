"use client"

import { useCallback, useEffect, useState } from "react"
import {
  clearMediaGraphStorage,
  DEFAULT_APP_CONFIG,
  readStorageJson,
  STORAGE_KEYS,
  writeStorageJson,
  type AppConfig,
} from "@/lib/storage"

export function useAppConfig() {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_APP_CONFIG)

  useEffect(() => {
    setConfig(readStorageJson<AppConfig>(STORAGE_KEYS.CONFIG, DEFAULT_APP_CONFIG))
  }, [])

  const updateConfig = useCallback((patch: Partial<AppConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch }
      writeStorageJson(STORAGE_KEYS.CONFIG, next)
      return next
    })
  }, [])

  const resetWorkspace = useCallback(() => {
    clearMediaGraphStorage()
    setConfig(DEFAULT_APP_CONFIG)
  }, [])

  return { config, updateConfig, resetWorkspace }
}
