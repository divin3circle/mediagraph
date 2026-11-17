"use client"

import { useEffect, useState } from "react"

export function useThemeMode() {
  const [isDark, setIsDark] = useState(true)

  useEffect(() => {
    if (typeof window === "undefined") return
    const sync = () => setIsDark(document.documentElement.classList.contains("dark"))
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    })
    return () => observer.disconnect()
  }, [])

  const toggleTheme = () => {
    if (typeof window === "undefined") return
    const next = !isDark
    document.documentElement.classList.toggle("dark", next)
    window.localStorage.setItem("theme", next ? "dark" : "light")
    setIsDark(next)
  }

  return { isDark, toggleTheme }
}
