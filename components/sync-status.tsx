"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { RefreshCw, CheckCircle, AlertCircle, Clock } from "lucide-react"
import { isTauri, getSyncStatus, triggerSync, type SyncStatus } from "@/lib/tauri-auth"

export function SyncStatusWidget() {
  const [status, setStatus] = useState<SyncStatus>({
    last_sync: null,
    is_syncing: false,
    pending_operations: 0,
    error: null,
  })
  const [syncing, setSyncing] = useState(false)

  const loadStatus = async () => {
    if (!isTauri()) return

    try {
      const syncStatus = await getSyncStatus()
      setStatus(syncStatus)
    } catch (error) {
      console.error("[v0] Failed to get sync status:", error)
    }
  }

  useEffect(() => {
    loadStatus()

    // Poll sync status every 10 seconds
    const interval = setInterval(loadStatus, 10000)
    return () => clearInterval(interval)
  }, [])

  const handleSync = async () => {
    if (!isTauri() || syncing) return

    setSyncing(true)
    try {
      console.log("[v0] Triggering manual sync")
      await triggerSync()
      await loadStatus()
    } catch (error: any) {
      console.error("[v0] Sync failed:", error)
      setStatus((prev) => ({ ...prev, error: error.message }))
    } finally {
      setSyncing(false)
    }
  }

  if (!isTauri()) {
    return null
  }

  return (
    <div className="flex items-center gap-2">
      {status.error ? (
        <Badge variant="destructive" className="flex items-center gap-1">
          <AlertCircle className="h-3 w-3" />
          Sync Error
        </Badge>
      ) : status.is_syncing || syncing ? (
        <Badge variant="secondary" className="flex items-center gap-1">
          <RefreshCw className="h-3 w-3 animate-spin" />
          Syncing...
        </Badge>
      ) : status.pending_operations > 0 ? (
        <Badge variant="secondary" className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {status.pending_operations} pending
        </Badge>
      ) : (
        <Badge variant="secondary" className="flex items-center gap-1">
          <CheckCircle className="h-3 w-3" />
          Synced
        </Badge>
      )}

      <Button variant="ghost" size="sm" onClick={handleSync} disabled={syncing || status.is_syncing}>
        <RefreshCw className={`h-4 w-4 ${syncing || status.is_syncing ? "animate-spin" : ""}`} />
      </Button>
    </div>
  )
}
