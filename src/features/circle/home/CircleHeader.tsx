"use client"

import Link from "next/link"
import { Logo } from "@/components/brand/Logo"
import { ThemeSwitch } from "@/components/theme/ThemeSwitch"
import { ChatIcon, HomeIcon, UserIcon, UsersIcon, cn } from "@/components/ui"
import { useChatUnread } from "@/hooks/useChatUnread"
import type { ReactNode } from "react"

/**
 * Shared Circle navigation: a sidebar from 1024px; below that a slim top bar (wordmark and theme switch) and the tab bar at
 * the bottom of the screen (components/layout/MobileTabBar) carry the same four places.
 */
const ICON = 20
const CIRCLE_NAV: Array<{ href: string; label: string; icon: ReactNode }> = [
  { href: "/circle", label: "Circle", icon: <HomeIcon size={ICON} /> },
  { href: "/circle/chat", label: "Chat", icon: <ChatIcon size={ICON} /> },
  { href: "/circle/members", label: "Members", icon: <UsersIcon size={ICON} /> },
  { href: "/profile", label: "Profile", icon: <UserIcon size={ICON} /> },
]

/** Desktop: a tall ink card pinned to the left edge. */
export function CircleSidebar({ current = "/circle" }: { current?: string }) {
  const unread = useChatUnread()
  return (
    <aside className="sticky top-0 hidden h-dvh w-[15.5rem] shrink-0 p-4 lg:block">
      <nav aria-label="Circle" className="flex h-full flex-col gap-6 rounded-ds-card bg-ds-card p-5 text-ds-text-on-card">
        <Link href="/" aria-label="Al Habl, home" className="ds-focus block w-32 rounded-md">
          <Logo width={160} alwaysWhite priority fluid />
        </Link>

        <ul className="flex list-none flex-col gap-1">
          {CIRCLE_NAV.map((item) => {
            const active = item.href === current
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "ds-focus flex min-h-12 items-center gap-3 rounded-full px-4 text-base font-semibold no-underline transition-colors",
                    active ? "bg-ds-gold text-ds-ink" : "text-ds-text-on-card hover:bg-ds-text-on-card/10"
                  )}
                >
                  {item.icon}
                  {item.label}
                  {item.href === "/circle/chat" && unread > 0 && !active && (
                    <span className="ml-auto inline-flex h-6 min-w-6 items-center justify-center rounded-lg bg-ds-gold px-1.5 text-xs font-bold tabular-nums text-ds-ink">
                      <span aria-hidden="true">{unread > 99 ? "99+" : unread}</span>
                      <span className="sr-only">{unread} unread messages</span>
                    </span>
                  )}
                </Link>
              </li>
            )
          })}
        </ul>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-ds-border pt-4">
          <span className="ds-small text-ds-muted-on-card">Theme</span>
          <ThemeSwitch size="md" variant="paper" />
        </div>
      </nav>
    </aside>
  )
}

/** Below 1024px: the wordmark and the theme switch. The four places of the app are one tap away in the tab bar. */
export function CircleTopBar() {
  return (
    <header className="flex shrink-0 items-center justify-between gap-3 lg:hidden">
      <Link href="/" aria-label="Al Habl, home" className="ds-focus -my-3 block w-[96px] shrink-0 rounded-md sm:w-[130px]">
        <Logo width={160} priority fluid />
      </Link>
      <div className="flex rounded-full bg-ds-card p-1 text-ds-text-on-card shadow-[var(--ds-shadow-card)]">
        <ThemeSwitch size="md" variant="ghost" />
      </div>
    </header>
  )
}
