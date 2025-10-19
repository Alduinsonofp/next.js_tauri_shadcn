"use client"

import { invoke } from "@tauri-apps/api/tauri"

export interface User {
  id: string
  email: string
  username: string
  role: "admin" | "user"
  is_active: boolean
}

export interface LoginResponse {
  user: User
  token: string
}

export interface SyncStatus {
  last_sync: string | null
  is_syncing: boolean
  pending_operations: number
  error: string | null
}

// Check if running in Tauri
export const isTauri = () => {
  return typeof window !== "undefined" && "__TAURI__" in window
}

// Online login via Supabase
export async function onlineLogin(email: string, password: string): Promise<LoginResponse> {
  if (!isTauri()) {
    throw new Error("Tauri is not available")
  }

  console.log("[v0] Calling Tauri online_login")
  return await invoke<LoginResponse>("online_login", { email, password })
}

// Offline login via local hash
export async function offlineLogin(email: string, password: string): Promise<LoginResponse> {
  if (!isTauri()) {
    throw new Error("Tauri is not available")
  }

  console.log("[v0] Calling Tauri offline_login")
  return await invoke<LoginResponse>("offline_login", { email, password })
}

// Logout
export async function logout(): Promise<void> {
  if (!isTauri()) {
    return
  }

  console.log("[v0] Calling Tauri logout")
  await invoke("logout")
}

// Get current user
export async function getCurrentUser(): Promise<User | null> {
  if (!isTauri()) {
    return null
  }

  return await invoke<User | null>("get_current_user")
}

// Create user (admin only, online only)
export async function createUser(
  email: string,
  username: string,
  password: string,
  role: "admin" | "user",
): Promise<User> {
  if (!isTauri()) {
    throw new Error("Tauri is not available")
  }

  console.log("[v0] Calling Tauri create_user")
  return await invoke<User>("create_user", { email, username, password, role })
}

// List all users
export async function listUsers(): Promise<User[]> {
  if (!isTauri()) {
    return []
  }

  return await invoke<User[]>("list_users")
}

// Disable user (admin only)
export async function disableUser(userId: string): Promise<void> {
  if (!isTauri()) {
    throw new Error("Tauri is not available")
  }

  console.log("[v0] Calling Tauri disable_user")
  await invoke("disable_user", { userId })
}

// Trigger sync
export async function triggerSync(): Promise<void> {
  if (!isTauri()) {
    throw new Error("Tauri is not available")
  }

  console.log("[v0] Triggering sync")
  await invoke("trigger_sync")
}

// Get sync status
export async function getSyncStatus(): Promise<SyncStatus> {
  if (!isTauri()) {
    return {
      last_sync: null,
      is_syncing: false,
      pending_operations: 0,
      error: null,
    }
  }

  return await invoke<SyncStatus>("get_sync_status")
}
