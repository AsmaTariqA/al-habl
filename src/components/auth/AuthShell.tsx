import Link from "next/link"
import type { ReactNode } from "react"
import { Logo } from "@/components/brand/Logo"
import { ThemeSwitch } from "@/components/theme/ThemeSwitch"

/**
 * Frame for the single-card screens (login, callback, invite, contact): the page colour, the wordmark, the theme
 * switch and a centred column for one notched card. Same container rhythm as the landing page.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-ds-page text-ds-text">
      <header className="mx-auto flex w-full max-w-[1320px] items-center justify-between px-4 pt-4 sm:px-8 xl:px-[64px] xl:pt-6">
        <Link href="/" aria-label="Al Habl, home" className="ds-focus -my-3 block w-[130px] rounded-md sm:w-[170px]">
          <Logo width={170} priority fluid />
        </Link>
        <div className="flex items-center gap-2 sm:gap-4">
          <Link
            href="/"
            className="ds-focus ds-body inline-flex min-h-11 items-center rounded-full px-3 font-medium underline-offset-[6px] hover:underline"
          >
            Back to home
          </Link>
          <ThemeSwitch size="md" variant="ink" />
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[640px] flex-1 flex-col justify-center px-4 py-10 sm:px-6 md:py-16">
        {children}
      </main>
    </div>
  )
}
