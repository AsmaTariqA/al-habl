"use client"

import { useEffect } from "react"
import { SERVICE_WORKER_URL } from "@/lib/pwa"
import { watchInstall } from "@/lib/pwa-install"

/**
 * Mounted once in the root layout. It keeps the browser's "can be installed" signal for the footer button, and in a
 * production build it registers the service worker (public/sw.js), which is what makes the app installable and gives
 * the offline page. Renders nothing.
 */
export function PwaBootstrap() {
  useEffect(() => watchInstall(), [])

  useEffect(() => {
    // Not in development: dev files are not content-hashed, so a cached copy would hide your edits.
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return
    const register = () => {
      // updateViaCache "none": the browser always checks sw.js itself, so a new version is picked up on the next visit
      navigator.serviceWorker.register(SERVICE_WORKER_URL, { scope: "/", updateViaCache: "none" }).catch(() => {
        /* the app works without it; there is nothing to tell the visitor */
      })
    }
    if (document.readyState === "complete") {
      register()
      return
    }
    // wait for the page to finish loading, so registering never competes with it
    window.addEventListener("load", register, { once: true })
    return () => window.removeEventListener("load", register)
  }, [])

  return null
}
