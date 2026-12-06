"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import gsap from "gsap"
import { InstallApp } from "@/components/layout/InstallApp"
import { Button, CloseIcon, IconButton, LogInIcon, MenuIcon } from "@/components/ui"

/**
 * Navigation below 1280px, where the header links do not fit.
 * A native <dialog> (focus trap, Esc, inert page) dressed as a top sheet. GSAP choreographs
 * the open (sheet unrolls, then links rise from a mask) and plays it backwards to close.
 */
export type MenuLink = { href: string; label: string }

export function MobileMenu({ links, enterHref, ctaLabel = "Log in" }: { links: MenuLink[]; enterHref: string; ctaLabel?: string }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const tl = useRef<gsap.core.Timeline | null>(null)
  const [open, setOpen] = useState(false)

  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

  useEffect(() => {
    const el = sheet.current
    if (!el) return
    const items = el.querySelectorAll("[data-menu-item]")
    tl.current = gsap
      .timeline({ paused: true, defaults: { ease: "expo.out" } })
      .fromTo(el, { clipPath: "inset(0% 0% 100% 0% round 0 0 32px 32px)" }, { clipPath: "inset(0% 0% 0% 0% round 0 0 32px 32px)", duration: 0.7 })
      .fromTo(items, { yPercent: 110 }, { yPercent: 0, duration: 0.7, stagger: 0.06 }, "-=0.45")
    return () => {
      tl.current?.kill()
    }
  }, [])

  function show() {
    const d = dialog.current
    if (!d) return
    d.showModal()
    setOpen(true)
    if (reduced()) tl.current?.progress(1)
    else tl.current?.timeScale(1).play(0)
  }

  function hide(after?: () => void) {
    const d = dialog.current
    if (!d) return
    const finish = () => {
      d.close()
      setOpen(false)
      after?.()
    }
    if (reduced() || !tl.current) return finish()
    tl.current.timeScale(1.6).reverse().eventCallback("onReverseComplete", () => {
      tl.current?.eventCallback("onReverseComplete", null)
      finish()
    })
  }

  return (
    <>
      <IconButton
        label="Open menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        variant="ghost"
        size="md"
        className="xl:hidden"
        onClick={show}
      >
        <MenuIcon size={24} />
      </IconButton>

      <dialog
        ref={dialog}
        aria-label="Site menu"
        className="m-0 h-auto max-h-none w-full max-w-none bg-transparent p-0 text-ds-text backdrop:bg-[var(--ds-scrim)]"
        onCancel={(e) => {
          e.preventDefault() // play the close animation instead of snapping shut
          hide()
        }}
        onClick={(e) => {
          if (e.target === dialog.current) hide()
        }}
      >
        <div ref={sheet} className="bg-ds-card px-5 pb-8 pt-5 text-ds-text-on-card shadow-[var(--ds-shadow-card)] sm:px-8">
          <div className="flex justify-end">
            <IconButton label="Close menu" variant="ghost" size="md" onClick={() => hide()}>
              <CloseIcon size={24} />
            </IconButton>
          </div>
          <nav aria-label="Site" className="mt-2">
            <ul className="flex list-none flex-col">
              {links.map((l) => (
                <li key={l.href} className="overflow-hidden border-b border-ds-border">
                  <Link
                    data-menu-item
                    href={l.href}
                    onClick={(e) => {
                      // let the sheet close before jumping to an in-page section
                      if (l.href.startsWith("#")) {
                        e.preventDefault()
                        hide(() => document.querySelector(l.href)?.scrollIntoView({ behavior: reduced() ? "auto" : "smooth" }))
                      } else hide()
                    }}
                    className="ds-focus ds-display-md flex min-h-14 items-center no-underline"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {/* both buttons are menu items with a mask of their own, so each rises from its own edge like the links */}
          <div className="mt-6">
            <div className="overflow-hidden">
              <div data-menu-item>
                <Button href={enterHref} size="lg" icon={<LogInIcon size={22} />} className="w-full">
                  {ctaLabel}
                </Button>
              </div>
            </div>
            <InstallApp variant="menu" />
          </div>
        </div>
      </dialog>
    </>
  )
}
