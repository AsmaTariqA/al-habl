"use client"

import { useSyncExternalStore } from "react"

/**
 * Returns true when `(min-width: <breakpoint>px)` matches the viewport.
 * SSR-safe: `false` on the server and during hydration, then the real value.
 */
export function useMinWidth(breakpointPx: number) {
  const query = `(min-width: ${breakpointPx}px)`
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query)
      mql.addEventListener("change", onChange)
      return () => mql.removeEventListener("change", onChange)
    },
    () => window.matchMedia(query).matches,
    () => false
  )
}
