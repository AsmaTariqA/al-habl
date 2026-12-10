/**
 * "The sign-in is over." The server marks such an answer with this header; in the browser, whatever sees it first (the
 * token request or a Quran.Foundation call) raises one flag for the whole tab, and the signed-in screens
 * (components/auth/SessionGate) then ask the person to sign in again instead of showing an empty account.
 * No React in here: server code imports the header name too.
 */
export const SESSION_EXPIRED_HEADER = "x-session-expired"

let expired = false
const listeners = new Set<() => void>()

export function markSessionExpired() {
  if (expired || typeof window === "undefined") return
  expired = true
  listeners.forEach((listener) => listener())
}

export function isSessionExpired() {
  return expired
}

export function subscribeSessionExpired(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
