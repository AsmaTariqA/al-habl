"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { ChatIcon, HomeIcon, UserIcon, UsersIcon, cn } from "@/components/ui"
import { useChatUnread } from "@/hooks/useChatUnread"

/**
 * The phone's main navigation: a floating ink pill at the bottom of the screen with the four places of the app. It shows
 * below 1024px (from there the desktop sidebar takes over) and lives in the (app) layout, so it stays put while the pages
 * change underneath it.
 *
 * - It sits above the home-indicator area (env(safe-area-inset-bottom)) and tells the pages how much room it takes through
 *   `--tabbar-h` (globals.css), which they add to their bottom padding.
 * - While a text field has focus on a touch screen it steps aside: the on-screen keyboard needs the room, and the message
 *   box must sit right above it.
 */
const TABS = [
  { href: "/circle", label: "Circle", Icon: HomeIcon },
  { href: "/circle/chat", label: "Chat", Icon: ChatIcon },
  { href: "/circle/members", label: "Members", Icon: UsersIcon },
  { href: "/profile", label: "Profile", Icon: UserIcon },
] as const

/** inputs that never open the keyboard */
const NO_KEYBOARD = new Set(["button", "checkbox", "color", "file", "image", "radio", "range", "reset", "submit"])

function opensKeyboard(el: Element | null) {
  if (!(el instanceof HTMLElement)) return false
  if (el instanceof HTMLTextAreaElement) return true
  if (el instanceof HTMLInputElement) return !NO_KEYBOARD.has(el.type)
  return el.isContentEditable
}

function useKeyboardOpen() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const touch = window.matchMedia("(pointer: coarse)")
    const sync = () => setOpen(touch.matches && opensKeyboard(document.activeElement))
    // moving from one field to the next passes through a moment with no focus: let it settle first
    const settle = () => void window.setTimeout(sync, 0)
    document.addEventListener("focusin", sync)
    document.addEventListener("focusout", settle)
    return () => {
      document.removeEventListener("focusin", sync)
      document.removeEventListener("focusout", settle)
    }
  }, [])
  return open
}

/** `current` overrides the address bar, for the design-system previews that do not live at the real routes. */
export function MobileTabBar({ current }: { current?: string }) {
  const pathname = usePathname()
  const path = current ?? pathname
  const unread = useChatUnread()
  const typing = useKeyboardOpen()

  // the pages read these two flags (globals.css): the bar is on screen, and it is out of the way while typing
  useEffect(() => {
    const root = document.documentElement
    root.setAttribute("data-tabbar", "")
    return () => root.removeAttribute("data-tabbar")
  }, [])
  useEffect(() => {
    const root = document.documentElement
    root.toggleAttribute("data-typing", typing)
    return () => root.removeAttribute("data-typing")
  }, [typing])

  return (
    <nav
      aria-label="Main"
      hidden={typing}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] lg:hidden"
    >
      <ul className="pointer-events-auto mx-auto flex max-w-md list-none items-stretch gap-1 rounded-full border border-ds-border bg-ds-card p-1.5 text-ds-text-on-card shadow-[var(--ds-shadow-card)]">
        {TABS.map(({ href, label, Icon }) => {
          const active = href === "/circle" ? path === "/circle" : path === href || path.startsWith(`${href}/`)
          const showUnread = href === "/circle/chat" && unread > 0 && !active
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "ds-focus relative flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-full text-xs font-semibold no-underline transition-colors",
                  active ? "bg-ds-gold text-ds-ink" : "text-ds-muted-on-card active:bg-ds-text-on-card/10"
                )}
              >
                <Icon size={22} />
                {label}
                {showUnread ? (
                  <span className="absolute right-[18%] top-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ds-gold px-1 text-xs font-bold tabular-nums text-ds-ink">
                    <span aria-hidden="true">{unread > 99 ? "99+" : unread}</span>
                    <span className="sr-only">{unread} unread messages</span>
                  </span>
                ) : null}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
