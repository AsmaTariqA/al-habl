import { useSyncExternalStore } from "react"

/**
 * "Install the app" support, browser side.
 *
 * Chrome, Edge and Samsung Internet announce that the app can be installed with a `beforeinstallprompt` event, which
 * fires once per page load and can only be replayed if somebody kept it: `watchInstall()` (called from PwaBootstrap in
 * the root layout) keeps it, and the Install buttons (navbar, menu, footer) ask for it later. Everywhere else (Safari on
 * iPhone/iPad, Firefox, a development build where no service worker is registered, a browser that has not offered the
 * event yet) the button is still there and explains how that browser installs a site; it is only hidden once the app is
 * installed or is already the window you are looking at.
 */
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

/** What the install button does right now: nothing (hidden), opens the browser's own dialog, or shows how to install by hand. */
export type InstallState = "installed" | "prompt" | "help"

let deferred: InstallPromptEvent | null = null
let installed = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

/** Starts listening for the browser's install signals; returns the function that stops. Call it once, early. */
export function watchInstall() {
  const onPrompt = (event: Event) => {
    // keep the event for our own button instead of the browser's automatic mini-bar (the browser's menu still offers install)
    event.preventDefault()
    deferred = event as InstallPromptEvent
    notify()
  }
  const onInstalled = () => {
    deferred = null
    installed = true
    notify()
  }
  window.addEventListener("beforeinstallprompt", onPrompt)
  window.addEventListener("appinstalled", onInstalled)
  return () => {
    window.removeEventListener("beforeinstallprompt", onPrompt)
    window.removeEventListener("appinstalled", onInstalled)
  }
}

/** Already running as an installed app (a standalone window, or iOS's home-screen launch). */
function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
}

function isIosDevice() {
  // iPadOS 13+ calls itself a Mac, but it has a touch screen
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
}

function snapshot(): InstallState {
  if (installed || isStandalone()) return "installed"
  return deferred ? "prompt" : "help"
}

/** Which set of by-hand instructions fits this browser. Read when the button is pressed, never while rendering. */
export type InstallHelp = "ios" | "android" | "chromium" | "safari" | "other"

export function installHelp(): InstallHelp {
  const ua = navigator.userAgent
  if (isIosDevice()) return "ios"
  if (/Android/i.test(ua)) return "android"
  // Edge, Opera, Samsung Internet and Brave all carry Chrome's name in their user agent
  if (/Chrome\/|Edg\/|OPR\/|SamsungBrowser\//.test(ua)) return "chromium"
  if (/Safari\//.test(ua) && !/Chromium|Android/.test(ua)) return "safari"
  return "other"
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * The server and the first client render say "help", so the button is part of the page from the first paint (no button
 * popping into the navbar after hydration); the real answer arrives right after. Inside an installed app the button is
 * also hidden by CSS (`[data-install]` in globals.css), so that window never flashes it.
 */
export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, snapshot, (): InstallState => "help")
}

/**
 * Opens the browser's own install dialog and resolves with what the person chose. "unavailable" means no dialog was
 * shown (there is no saved event, or the browser refused it, for instance because the press was not a real tap or
 * click), and the caller then shows the how-to steps instead of nothing.
 */
export async function promptInstall(): Promise<"accepted" | "dismissed" | "unavailable"> {
  const event = deferred
  if (!event) return "unavailable"
  // an install event can be used only once
  deferred = null
  notify()
  try {
    await event.prompt()
    return (await event.userChoice).outcome
  } catch {
    return "unavailable"
  }
}
