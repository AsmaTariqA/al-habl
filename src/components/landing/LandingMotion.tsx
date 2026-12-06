"use client"

import { useEffect, useRef } from "react"
import type { ReactNode } from "react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"

/**
 * Landing-page motion system (GSAP + ScrollTrigger). The markup is a server component and only
 * carries data attributes; every choreography lives here.
 *
 * ONE VOCABULARY (tokens below): entrances use EASE.out, scroll transitions EASE.inOut, small
 * snaps EASE.snap, the swing ease is kept for small accents. Durations come from DUR, staggers from STAGGER.
 *
 * Motion budget (docs/design-review.md, M6): three signature effects plus a few that answer a task.
 *   intro      the hero card opens from its own CTA notch (clip-path), headline letters rise from a mask,
 *              the stat rule draws, the verse card unrolls right-to-left and its gold underline draws.
 *   vision     SIGNATURE. Desktop: the card pins and ONLY the tiles inside it travel sideways. Titles and
 *              body text never move on their own. Phones: tiles unroll (clip).
 *   stack      SIGNATURE. Desktop: statement > award > librarian panels pin and stack; the covered one
 *              scales back slowly (smoothed scrub, never fades).
 *   words      SIGNATURE. The statement lights up word by word as you read.
 *   counters   the award numbers count up. accordion: FAQ height animates. nav: an indicator follows the section.
 * Cut on purpose: scrubbed heading letters, flip tiles, wipes, scale-ins, rope drops, magnetic buttons.
 *
 * Motion off (?motion=off): no movement. Intro pieces only fade, sections keep their
 * ordinary layout, and the nav indicator jumps.
 * Default is ON for everyone: there is no visitor switch, and the OS reduced-motion setting is intentionally not read
 * here. ?motion=off is for checking the static layout.
 */

const EASE = { out: "expo.out", inOut: "power3.inOut", snap: "back.out(1.4)", swing: "elastic.out(1, 0.4)" }
const DUR = { fast: 0.45, base: 0.8, slow: 1.2 }
const STAGGER = 0.05
const CARD_RADIUS = "32px"

export function LandingMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger)
    const scope = root.current
    if (!scope) return
    const all = <T extends HTMLElement = HTMLElement>(sel: string, within: ParentNode = scope) =>
      Array.from(within.querySelectorAll<T>(sel))
    const one = <T extends HTMLElement = HTMLElement>(sel: string) => scope.querySelector<T>(sel)
    const mm = gsap.matchMedia()

    // Motion is ON by default (the OS setting does not disable it); ?motion=off shows the static layout for a visit.
    const off = new URLSearchParams(window.location.search).get("motion") === "off"
    if (off) scope.dataset.motion = "off"
    const REDUCED = off ? "(min-width: 0px)" : "(max-width: 0px)"
    const FULL = off ? "(max-width: 0px)" : "(min-width: 0px)"
    const DESKTOP = "(min-width: 1024px)"
    const refreshSoon = () => requestAnimationFrame(() => ScrollTrigger.refresh())

    /* ── shared: nav indicator follows the section in view (instant when reduced) ── */
    const navIndicator = (dur: number) => {
      const wrap = one("[data-nav-links]")
      const ind = one("[data-nav-indicator]")
      if (!wrap || !ind) return () => {}
      const links = all<HTMLAnchorElement>("[data-nav-link]")
      let active: HTMLElement | null = null
      const moveTo = (a: HTMLElement | null) => {
        if (!a) return gsap.to(ind, { opacity: 0, duration: dur * 0.6, overwrite: true })
        const r = a.getBoundingClientRect()
        const w = wrap.getBoundingClientRect()
        gsap.to(ind, { x: r.left - w.left, width: r.width, opacity: 1, duration: dur, ease: EASE.out, overwrite: true })
      }
      const offs: Array<() => void> = []
      links.forEach((a) => {
        const href = a.dataset.navLink ?? ""
        const section = href.startsWith("#") ? document.querySelector(href) : null
        if (section) {
          ScrollTrigger.create({
            trigger: section,
            start: "top 55%",
            end: "bottom 55%",
            onToggle: (self) => {
              if (self.isActive) {
                active = a
                a.setAttribute("aria-current", "location")
                moveTo(a)
              } else if (active === a) {
                active = null
                a.removeAttribute("aria-current")
                moveTo(null)
              }
            },
          })
        }
        const enter = () => moveTo(a)
        a.addEventListener("pointerenter", enter)
        offs.push(() => a.removeEventListener("pointerenter", enter))
      })
      const leave = () => moveTo(active)
      wrap.addEventListener("pointerleave", leave)
      offs.push(() => wrap.removeEventListener("pointerleave", leave))
      return () => offs.forEach((f) => f())
    }

    /* ── REDUCED: still, legible, finished ───────────────────────────────── */
    mm.add(REDUCED, () => {
      gsap.to(all("[data-gsap-hide]"), { opacity: 1, duration: 0.6, ease: "none", stagger: 0.03 })
      return navIndicator(0)
    })

    /* ── FULL, every screen ──────────────────────────────────────────────── */
    mm.add(FULL, () => {
      const cleanups: Array<() => void> = []

      // 1. INTRO: one master timeline, readable within ~0.6s, settled by ~1.8s
      const header = all('[data-gsap-hide="hero-header"]')
      const main = all("[data-hero-main]")
      const verse = all("[data-hero-verse]")
      const intro = gsap.timeline({
        defaults: { ease: EASE.out },
        onComplete: () => gsap.set([...main, ...verse], { clearProps: "clipPath" }), // let shadows show again
      })
      intro
        .fromTo(header, { y: -28, opacity: 0 }, { y: 0, opacity: 1, duration: DUR.base })
        // the card opens from its bottom-left corner, where the CTA lives
        .fromTo(
          main,
          { opacity: 1, clipPath: `inset(62% 58% 0% 0% round ${CARD_RADIUS})` },
          { clipPath: `inset(0% 0% 0% 0% round ${CARD_RADIUS})`, duration: DUR.slow },
          0.1
        )
        .fromTo(all('[data-gsap-hide="hero-char"]'), { opacity: 1, yPercent: 115 }, { yPercent: 0, duration: 1.05, stagger: STAGGER }, 0.45)
        .fromTo(all('[data-gsap-hide="hero-fade"]'), { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: DUR.base, stagger: 0.08 }, 0.75)
        .fromTo(all("[data-draw-line]"), { scaleX: 0 }, { scaleX: 1, duration: DUR.slow, ease: EASE.inOut }, 0.85)
        // the verse card unrolls right-to-left, the direction the verse is read
        .fromTo(
          verse,
          { opacity: 1, clipPath: `inset(0% 0% 0% 100% round ${CARD_RADIUS})` },
          { clipPath: `inset(0% 0% 0% 0% round ${CARD_RADIUS})`, duration: DUR.slow, ease: EASE.inOut },
          0.3
        )
        .to(all("[data-sweep]"), { backgroundSize: "100% 3px", duration: 0.9, ease: EASE.inOut }, 1.15)
        .fromTo(all('[data-gsap-hide="hero-notch"]'), { opacity: 0, x: 70 }, { opacity: 1, x: 0, duration: DUR.base, ease: EASE.snap }, 1.0)

      // 2. STATEMENT: words light up as you read
      all("[data-words]").forEach((el) => {
        gsap.fromTo(
          all("[data-word]", el),
          { opacity: 0.16 },
          { opacity: 1, ease: "none", stagger: 0.18, scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 50%", scrub: true } }
        )
      })

      // 3. COUNTERS
      all("[data-count]").forEach((el) => {
        const target = Number(el.dataset.count)
        const counter = { value: 0 }
        el.textContent = "0"
        gsap.to(counter, {
          value: target,
          duration: 1.8,
          ease: "power2.out",
          onUpdate: () => {
            el.textContent = String(Math.round(counter.value))
          },
          scrollTrigger: { trigger: el, start: "top 90%", once: true },
        })
      })

      // 4. ACCORDION: animate height instead of snapping (native <details> stays the source of truth)
      const onAccordion = (e: MouseEvent) => {
        const summary = (e.target as HTMLElement).closest("summary")
        const details = summary?.parentElement as HTMLDetailsElement | null
        if (!summary || !details?.matches("[data-accordion]")) return
        const body = details.querySelector<HTMLElement>("[data-accordion-body]")
        if (!body) return
        e.preventDefault()
        if (details.open) {
          const pb = getComputedStyle(body).paddingBottom
          gsap.fromTo(
            body,
            { height: body.offsetHeight, paddingBottom: pb },
            {
              height: 0,
              paddingBottom: 0,
              duration: DUR.fast,
              ease: EASE.inOut,
              onComplete: () => {
                details.open = false
                gsap.set(body, { clearProps: "height,paddingBottom" })
                refreshSoon()
              },
            }
          )
        } else {
          details.open = true
          const pb = getComputedStyle(body).paddingBottom
          gsap.fromTo(
            body,
            { height: 0, paddingBottom: 0 },
            {
              height: "auto",
              paddingBottom: pb,
              duration: 0.6,
              ease: EASE.out,
              onComplete: () => {
                gsap.set(body, { clearProps: "height,paddingBottom" })
                refreshSoon()
              },
            }
          )
        }
      }
      scope.addEventListener("click", onAccordion)
      cleanups.push(() => scope.removeEventListener("click", onAccordion))

      cleanups.push(navIndicator(DUR.fast))
      return () => cleanups.forEach((fn) => fn())
    })

    /* ── FULL, phones/tablets: vision tiles unroll from the top ─────────── */
    mm.add(`${FULL} and (max-width: 1023px)`, () => {
      all("[data-reveal-tile]").forEach((el) => {
        gsap.fromTo(
          el,
          { clipPath: "inset(0% 0% 100% 0% round 20px)" },
          { clipPath: "inset(0% 0% 0% 0% round 20px)", ease: EASE.inOut, scrollTrigger: { trigger: el, start: "top 92%", end: "top 60%", scrub: 0.5 } }
        )
      })
    })

    /* ── FULL, desktop: pinned horizontal story + stacking panels ────────── */
    mm.add(`${FULL} and ${DESKTOP}`, () => {
      const undo: Array<() => void> = []

      all("[data-hscroll]").forEach((section) => {
        const viewport = section.querySelector<HTMLElement>("[data-hscroll-viewport]")
        const track = section.querySelector<HTMLElement>("[data-hscroll-track]")
        if (!viewport || !track) return
        section.dataset.active = "true"
        undo.push(() => delete section.dataset.active)

        const distance = () => Math.max(0, track.scrollWidth - viewport.clientWidth)
        const tiles = all("[data-tile]", track)
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: section,
            start: "center center",
            end: () => `+=${distance() + window.innerHeight * 0.4}`,
            pin: true,
            scrub: 0.8,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        })
        // only the cards move: the row travels, and each tile eases a little further than the one before it
        tl.fromTo(track, { x: 0 }, { x: () => -distance(), duration: 1 }, 0).fromTo(
          tiles,
          { x: (i: number) => i * 36 },
          { x: 0, duration: 0.6, stagger: 0.08, ease: EASE.inOut },
          0
        )
      })

      all("[data-stack]").forEach((stack) => {
        const panels = all("[data-stack-panel]", stack)
        if (panels.length < 2) return
        stack.dataset.stacked = "true"
        panels.forEach((p, i) => p.style.setProperty("--i", String(i)))
        undo.push(() => {
          delete stack.dataset.stacked
          panels.forEach((p) => p.style.removeProperty("--i"))
        })
        // The covered panel recedes slowly (smoothed scrub, no fading): it only scales back.
        panels.slice(0, -1).forEach((panel, i) => {
          const next = panels[i + 1]
          const st = { trigger: next, start: "top 90%", end: () => `top ${72 + (i + 1) * 10}px`, scrub: 1.4 }
          gsap.set(panel, { transformOrigin: "50% 0%" })
          gsap.to(panel, { scale: 0.94, ease: "power1.inOut", scrollTrigger: st })

          // Notches are real cut-outs, so the covered card must not show through them: clip it to the strip
          // that is actually visible above the next card's top edge (nothing else of it is ever visible).
          const clip = () => {
            const full = panel.offsetHeight
            if (!full) return
            const scale = panel.getBoundingClientRect().height / full || 1
            const visible = (next.getBoundingClientRect().top - panel.getBoundingClientRect().top) / scale
            const cut = Math.max(0, full - visible)
            panel.style.clipPath = cut > 0 ? `inset(0 0 ${cut}px 0)` : ""
          }
          ScrollTrigger.create({
            trigger: next,
            start: "top bottom",
            end: "top top",
            onUpdate: clip,
            onRefresh: clip,
            onLeave: clip,
            onLeaveBack: () => {
              panel.style.clipPath = ""
            },
          })
          undo.push(() => {
            panel.style.clipPath = ""
          })
        })
      })

      return () => undo.forEach((fn) => fn())
    })

    // Pins and stacks depend on final layout (images, fonts): measure again once settled.
    const refresh = () => ScrollTrigger.refresh()
    window.addEventListener("load", refresh)
    document.fonts?.ready.then(refresh).catch(() => {})
    const late = window.setTimeout(refresh, 900)

    return () => {
      window.removeEventListener("load", refresh)
      window.clearTimeout(late)
      mm.revert()
    }
  }, [])

  return (
    <div ref={root} data-landing>
      <noscript>
        <style>{`[data-gsap-hide]{opacity:1!important}`}</style>
      </noscript>
      {children}
    </div>
  )
}
