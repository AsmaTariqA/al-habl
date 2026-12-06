"use client"

import { useCallback, useMemo, useSyncExternalStore } from "react"

/**
 * The user's own goals: anything they want to keep in front of them ("Memorise Surah Mulk", "Call my parents").
 * They are not tracked: there is no progress, just a clear list. Quran.Foundation only knows reading goals, so
 * these live on this device (localStorage, one list per account). A first-time user starts with one default goal
 * so the card is never blank; removing it is remembered.
 */
export type CustomGoal = { id: string; title: string }

export const CUSTOM_GOAL_MAX = 80

const DEFAULT_GOALS: CustomGoal[] = [{ id: "default-reflect", title: "Read and reflect on today's ayah" }]
const EVENT = "alhabl:custom-goals"
const storageKey = (userId: string | null) => `alhabl:custom-goals:${userId ?? "guest"}`

function parse(raw: string | null): CustomGoal[] {
  if (raw === null) return DEFAULT_GOALS
  try {
    const value: unknown = JSON.parse(raw)
    if (!Array.isArray(value)) return DEFAULT_GOALS
    const goals: CustomGoal[] = []
    for (const entry of value) {
      if (typeof entry !== "object" || entry === null) continue
      const { id, title } = entry as Record<string, unknown>
      if (typeof id === "string" && typeof title === "string" && title.trim()) goals.push({ id, title })
    }
    return goals
  } catch {
    return DEFAULT_GOALS
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange)
  window.addEventListener("storage", onChange)
  return () => {
    window.removeEventListener(EVENT, onChange)
    window.removeEventListener("storage", onChange)
  }
}

export function useCustomGoals(userId: string | null) {
  const key = storageKey(userId)
  const raw = useSyncExternalStore(
    subscribe,
    () => window.localStorage.getItem(key),
    () => null,
  )
  const goals = useMemo(() => parse(raw), [raw])

  const write = useCallback(
    (change: (current: CustomGoal[]) => CustomGoal[]) => {
      const next = change(parse(window.localStorage.getItem(key)))
      window.localStorage.setItem(key, JSON.stringify(next))
      window.dispatchEvent(new Event(EVENT))
    },
    [key],
  )

  const add = useCallback(
    (title: string) => {
      const clean = title.trim().slice(0, CUSTOM_GOAL_MAX)
      if (!clean) return
      write((current) => [...current, { id: crypto.randomUUID(), title: clean }])
    },
    [write],
  )

  const remove = useCallback((id: string) => write((current) => current.filter((goal) => goal.id !== id)), [write])

  return { goals, add, remove }
}
