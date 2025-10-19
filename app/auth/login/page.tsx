"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Wifi, WifiOff } from "lucide-react"
import { isTauri, onlineLogin, offlineLogin } from "@/lib/tauri-auth"

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [loginMode, setLoginMode] = useState<"online" | "offline">("online")

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    try {
      if (!isTauri()) {
        setError("This feature requires the desktop app")
        setLoading(false)
        return
      }

      console.log(`[v0] Attempting ${loginMode} login`)

      const response = loginMode === "online" ? await onlineLogin(email, password) : await offlineLogin(email, password)

      console.log("[v0] Login successful:", response.user)

      // Store user session
      localStorage.setItem("current_user", JSON.stringify(response.user))
      localStorage.setItem("auth_token", response.token)

      // Redirect to main app
      router.push("/")
    } catch (err: any) {
      console.error("[v0] Login error:", err)
      setError(err.message || "Login failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl">CloudPOS Login</CardTitle>
          <CardDescription>Sign in to access your point of sale system</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={loginMode} onValueChange={(v) => setLoginMode(v as "online" | "offline")}>
            <TabsList className="grid w-full grid-cols-2 mb-4">
              <TabsTrigger value="online" className="flex items-center gap-2">
                <Wifi className="h-4 w-4" />
                Online
              </TabsTrigger>
              <TabsTrigger value="offline" className="flex items-center gap-2">
                <WifiOff className="h-4 w-4" />
                Offline
              </TabsTrigger>
            </TabsList>

            <form onSubmit={handleLogin} className="space-y-4">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {loginMode === "offline" && (
                <Alert>
                  <AlertDescription>
                    Offline mode uses cached credentials. You must login online at least once.
                  </AlertDescription>
                </Alert>
              )}

              <TabsContent value="online" className="space-y-4 mt-0">
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="user@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </TabsContent>

              <TabsContent value="offline" className="space-y-4 mt-0">
                <div className="space-y-2">
                  <Label htmlFor="email-offline">Email</Label>
                  <Input
                    id="email-offline"
                    type="email"
                    placeholder="user@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password-offline">Password</Label>
                  <Input
                    id="password-offline"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </TabsContent>

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? "Signing in..." : "Sign In"}
              </Button>
            </form>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  )
}
