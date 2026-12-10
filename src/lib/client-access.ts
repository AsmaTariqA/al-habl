"use client"

import { markSessionExpired } from "@/lib/session-expired"

let cachedToken: string | null = null
let tokenExpiresAt: number = 0
/** the request to the server that is already under way, so that a screen full of queries sends only one */
let asking: Promise<string | null> | null = null

export async function getClientAccessToken(): Promise<string | null> {
  // 1. In-memory cache
  if (cachedToken && Date.now() < tokenExpiresAt - 60_000) {
    return cachedToken
  }

  // 2. Read from localStorage — set by callback page after login
  if (typeof window !== "undefined") {
    const stored = localStorage.getItem("qf_token")
    if (stored) {
      try {
        const payload = JSON.parse(atob(stored.split(".")[1]))
        if (payload.exp && payload.exp * 1000 > Date.now() + 60_000) {
          cachedToken = stored
          tokenExpiresAt = payload.exp * 1000
          return cachedToken
        }
      } catch { /* fall through */ }
    }
  }

  // 3. Token expired or missing — ask the server, which refreshes it if needed
  asking ??= askServer().finally(() => {
    asking = null
  })
  return asking
}

async function askServer(): Promise<string | null> {
  const res = await fetch("/api/auth/refresh", {
    method: "POST",
    credentials: "include",
  })

  if (res.status === 401) {
    clearCachedToken()
    markSessionExpired()
    return null
  }
  if (!res.ok) return null

  const { access_token, expiresIn } = await res.json()
  if (!access_token) return null

  if (typeof window !== "undefined") {
    localStorage.setItem("qf_token", access_token)
  }

  cachedToken = access_token
  tokenExpiresAt = Date.now() + (expiresIn ?? 3600) * 1000
  return cachedToken
}

export function clearCachedToken() {
  cachedToken = null
  tokenExpiresAt = 0
  if (typeof window !== "undefined") {
    localStorage.removeItem("qf_token")
  }
}