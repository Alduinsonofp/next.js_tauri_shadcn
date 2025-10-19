"use client"

import { useState, useEffect } from "react"
import { Moon, Sun, ImageIcon, LayoutGrid } from "lucide-react"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { getSettings, updateSettings } from "@/lib/db"
import type { Settings } from "@/lib/types"

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    loadSettings()
  }, [])

  const loadSettings = async () => {
    const data = await getSettings()
    setSettings(data)
    if (data.theme === "dark") {
      document.documentElement.classList.add("dark")
    } else {
      document.documentElement.classList.remove("dark")
    }
  }

  const handleSave = async (updates: Partial<Settings>) => {
    if (!settings) return

    setIsSaving(true)
    const newSettings = { ...settings, ...updates }
    await updateSettings(updates)
    setSettings(newSettings)

    if (updates.theme) {
      if (updates.theme === "dark") {
        document.documentElement.classList.add("dark")
      } else {
        document.documentElement.classList.remove("dark")
      }
    }

    if (updates.show_product_images !== undefined || updates.use_rectangular_cards !== undefined) {
      window.location.reload()
    }

    setIsSaving(false)
  }

  if (!settings) return <div>Loading...</div>

  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4">
          <div>
            <h1 className="text-2xl font-bold">Settings</h1>
            <p className="text-sm text-muted-foreground">Customize your POS system</p>
          </div>
        </div>
      </header>

      {/* Settings */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <div className="container mx-auto px-4 py-6 max-w-2xl space-y-6">
          {/* Appearance */}
          <Card>
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>Customize the look and feel of your POS</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label>Theme</Label>
                  <p className="text-sm text-muted-foreground">Switch between light and dark mode</p>
                </div>
                <div className="flex items-center gap-2">
                  <Sun className="h-4 w-4" />
                  <Switch
                    checked={settings.theme === "dark"}
                    onCheckedChange={(checked) => handleSave({ theme: checked ? "dark" : "light" })}
                    disabled={isSaving}
                  />
                  <Moon className="h-4 w-4" />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Product Display */}
          <Card>
            <CardHeader>
              <CardTitle>Product Display</CardTitle>
              <CardDescription>Configure how products are displayed</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5 flex-1">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="h-4 w-4" />
                    <Label>Show Product Images</Label>
                  </div>
                  <p className="text-sm text-muted-foreground">Display product images or use placeholder</p>
                </div>
                <Switch
                  checked={settings.show_product_images}
                  onCheckedChange={(checked) => handleSave({ show_product_images: checked })}
                  disabled={isSaving}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5 flex-1">
                  <div className="flex items-center gap-2">
                    <LayoutGrid className="h-4 w-4" />
                    <Label>Rectangular Card Layout</Label>
                  </div>
                  <p className="text-sm text-muted-foreground">Use rectangular cards instead of square cards</p>
                </div>
                <Switch
                  checked={settings.use_rectangular_cards}
                  onCheckedChange={(checked) => handleSave({ use_rectangular_cards: checked })}
                  disabled={isSaving}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
