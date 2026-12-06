"use client"

import { useEffect } from "react"

/**
 * Tells the stylesheet how the person is navigating, so a focus ring shows for the keyboard and never for a click
 * (see "Focus" in globals.css). Pressing Tab sets data-input="keys" on <html>; any pointer press clears it.
 * Only Tab switches it on, so typing into a field you just clicked never makes a ring appear.
 */
export function InputModality() {
  useEffect(() => {
    const root = document.documentElement
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Tab") root.dataset.input = "keys"
    }
    const onPointerDown = () => {
      delete root.dataset.input
    }
    window.addEventListener("keydown", onKeyDown, true)
    window.addEventListener("pointerdown", onPointerDown, true)
    return () => {
      window.removeEventListener("keydown", onKeyDown, true)
      window.removeEventListener("pointerdown", onPointerDown, true)
      delete root.dataset.input
    }
  }, [])

  return null
}
