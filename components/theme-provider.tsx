"use client"

import type React from "react"

import { useEffect, useState } from "react"
import { getSettings } from "@/lib/db"

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    loadTheme()
  }, [])

  const loadTheme = async () => {
    try {
      const settings = await getSettings()
      const theme = settings.theme || "dark"
      document.documentElement.classList.remove("light", "dark")
      document.documentElement.classList.add(theme)
    } catch (error) {
      console.error("Error loading theme:", error)
      document.documentElement.classList.add("dark")
    }
  }

  if (!mounted) {
    return <>{children}</>
  }

  return <>{children}</>
}
