"use client"

import Link from "next/link"
import { Logo } from "@/components/brand/Logo"
import { MobileMenu, type MenuLink } from "@/components/landing/MobileMenu"
import { InstallApp } from "@/components/layout/InstallApp"
import { ThemeSwitch } from "@/components/theme/ThemeSwitch"
import { Button, LogInIcon, NavPill, NavPillLink } from "@/components/ui"

/** Site header for the Profile hub: wordmark, in-page links, log out and the theme switch (same shell as the landing header). */
export const PROFILE_LINKS: MenuLink[] = [
  { href: "#circles", label: "My circles" },
  { href: "#activity", label: "Activity" },
  { href: "#archive", label: "Archive" },
  { href: "#account", label: "Account" },
]

export function ProfileHeader({ onLogout }: { onLogout: () => void }) {
  return (
    <header className="flex items-center gap-3 pt-4 md:gap-8 xl:pt-6">
      <Link href="/" aria-label="Al Habl, home" className="ds-focus -my-4 block w-[112px] shrink-0 rounded-md sm:w-[170px] md:-my-7 lg:w-[220px]">
        <Logo width={240} priority fluid />
      </Link>
      <NavPill label="Profile" size="lg" className="ml-auto min-w-0 justify-end">
        <div className="hidden items-center gap-7 xl:flex">
          {PROFILE_LINKS.map((l) => (
            <NavPillLink key={l.href} href={l.href}>
              {l.label}
            </NavPillLink>
          ))}
        </div>
        <div className="flex items-center gap-1 sm:gap-3 xl:ml-3 xl:border-l xl:border-ds-border xl:pl-6">
          <span className="hidden sm:block">
            <Button variant="outline" size="md" icon={<LogInIcon size={18} />} onClick={onLogout}>
              Log out
            </Button>
          </span>
          <InstallApp variant="nav" />
          <ThemeSwitch size="md" variant="ghost" />
          {/* between 1024 and 1280px, where neither the tab bar nor the inline links are there */}
          <span className="max-lg:hidden">
            <MobileMenu links={PROFILE_LINKS} enterHref="/" ctaLabel="Back to home" />
          </span>
        </div>
      </NavPill>
    </header>
  )
}
