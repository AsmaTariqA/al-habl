"use client"

import { useEffect, useRef } from "react"
import type { CSSProperties, HTMLAttributes, ReactNode } from "react"
import { cn } from "./cn"
import styles from "./card.module.css"

/**
 * Surface used by every panel in the mockups.
 *
 * tone    surface = main card (ink in both themes; the page is paper in light, near-black in dark)
 *         nested  = tile inside a surface card (charcoal)
 *         inverse = the one light tile in a bento (paper, ink text); use sparingly
 *         gold    = the one accent highlight (ink text in both themes)
 * radius  lg = 32px page-level cards, md = 20px tiles and list rows
 * notch   optional bite out of a corner holding a button or title tab.
 *
 * The notch is a REAL cut-out: once mounted, the card's outline is traced around it (a clip-path on
 * the surface layer), so whatever is behind the card (the page, or another card while stacking) shows
 * through and every edge stays complete. Before JS runs the notch is painted in `notchTone` instead
 * (same shape, filled with the colour behind the card), so there is no layout shift.
 * `notchTight` removes the notch's own padding, so the card edge hugs a button exactly.
 */
type Tone = "surface" | "nested" | "inverse" | "gold"
type Radius = "lg" | "md"
type NotchPosition = "bottom-right" | "bottom-left" | "top-left" | "top-right"
type NotchTone = "page" | "surface" | "nested" | "inverse" | "gold" | "modal"

export type CardProps = HTMLAttributes<HTMLDivElement> & {
  tone?: Tone
  radius?: Radius
  notch?: ReactNode
  notchPosition?: NotchPosition
  /** Pre-hydration fill only: the colour behind the card (page by default). */
  notchTone?: NotchTone
  /** A few pixels of padding around the notch content (instead of the default 8px): for buttons. */
  notchTight?: boolean
  /** Extra classes for the notch wrapper, e.g. "max-sm:hidden" when it cannot fit on small screens. */
  notchClassName?: string
}

const tones: Record<Tone, string> = {
  surface: "[--card-bg:var(--ds-card)] text-ds-text-on-card",
  nested: "[--card-bg:var(--ds-card-nested)] text-ds-text-on-card",
  inverse: "[--card-bg:var(--ds-card-inverse)] text-ds-ink",
  gold: "[--card-bg:var(--ds-gold)] text-ds-ink",
}

const radii: Record<Radius, string> = {
  lg: "rounded-ds-card",
  md: "rounded-ds-inner",
}

const notchBg: Record<NotchTone, string> = {
  page: "var(--ds-page)",
  surface: "var(--ds-card)",
  nested: "var(--ds-card-nested)",
  inverse: "var(--ds-card-inverse)",
  gold: "var(--ds-gold)",
  modal: "var(--ds-modal)",
}

const positions: Record<NotchPosition, string> = {
  "bottom-right": styles.bottomRight,
  "bottom-left": styles.bottomLeft,
  "top-left": styles.topLeft,
  "top-right": styles.topRight,
}

/**
 * Outline of a W×H card with an nw×nh notch cut from one corner. Corner radius R; the two points where
 * the notch meets the card's edges, and the notch's inner corner, are rounded with `fillet`.
 * Written for a bottom-left notch, then mirrored.
 *
 * The outline always stays a valid, smooth shape: the notch can never be larger than the card, and the two edges that
 * run along the notch need room for the notch's shoulder (radius f) and the card's far corner (radius R). On a narrow
 * screen, where a wide title notch leaves only a short stub of edge, the shoulder gives way first and then the far
 * corner, instead of the arcs crossing each other.
 */
function cardPath(W: number, H: number, R: number, nw: number, nh: number, fillet: number, pos: NotchPosition) {
  nw = Math.min(nw, W)
  nh = Math.min(nh, H)
  let f = Math.max(0, Math.min(fillet, nh / 2, nw / 2))
  let Rh = R // far corner on the horizontal edge next to the notch
  let Rv = R // far corner on the vertical edge next to the notch
  const roomH = W - nw
  const roomV = H - nh
  if (f + Rh > roomH) {
    f = Math.max(0, Math.min(f, roomH - Rh))
    Rh = Math.min(Rh, Math.max(0, roomH - f))
  }
  if (f + Rv > roomV) {
    f = Math.max(0, Math.min(f, roomV - Rv))
    Rv = Math.min(Rv, Math.max(0, roomV - f))
  }
  const mx = pos.endsWith("right")
  const my = pos.startsWith("top")
  const X = (x: number) => (mx ? W - x : x)
  const Y = (y: number) => (my ? H - y : y)
  const flip = mx !== my // a single mirror reverses every arc
  const sw = (s: 0 | 1) => (flip ? 1 - s : s)
  const p = (x: number, y: number) => `${X(x).toFixed(2)} ${Y(y).toFixed(2)}`
  const arc = (r: number, s: 0 | 1, x: number, y: number) => `A ${r} ${r} 0 0 ${sw(s)} ${p(x, y)}`
  return [
    `M ${p(Rv, 0)}`,
    `L ${p(W - R, 0)}`,
    arc(R, 1, W, R),
    `L ${p(W, H - Rh)}`,
    arc(Rh, 1, W - Rh, H),
    `L ${p(nw + f, H)}`,
    arc(f, 1, nw, H - f),
    `L ${p(nw, H - nh + f)}`,
    arc(f, 0, nw - f, H - nh),
    `L ${p(f, H - nh)}`,
    arc(f, 1, 0, H - nh - f),
    `L ${p(0, Rv)}`,
    arc(Rv, 1, Rv, 0),
    "Z",
  ].join(" ")
}

/** A fully rounded element (a button, a tab): its ends are half circles. */
function isPill(el: Element | null) {
  if (!(el instanceof HTMLElement)) return false
  const h = el.offsetHeight
  return h > 0 && (parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0) >= h / 2 - 0.5
}

/** Layout size of an observed box, to the fraction of a pixel (offsetWidth/offsetHeight round, and a transform would skew getBoundingClientRect). */
function boxOf(entry: ResizeObserverEntry) {
  const b = entry.borderBoxSize?.[0]
  const el = entry.target as HTMLElement
  return b ? { w: b.inlineSize, h: b.blockSize } : { w: el.offsetWidth, h: el.offsetHeight }
}

export function Card({
  tone = "surface",
  radius = "lg",
  notch,
  notchPosition = "bottom-right",
  notchTone = "page",
  notchTight = false,
  notchClassName,
  className,
  style,
  children,
  ...rest
}: CardProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const notchRef = useRef<HTMLDivElement>(null)
  const hasNotch = Boolean(notch)

  useEffect(() => {
    const root = rootRef.current
    const notchNode = notchRef.current
    if (!root || !notchNode) return
    // The sizes come from the observer, to the fraction of a pixel: rounded sizes left the outline up to half a pixel
    // off the card's real edge (a hairline at the right and bottom edges, and a notch that was not quite the size of its
    // button), and getBoundingClientRect would include a transform such as the scale of the stacking panels.
    const sizes = { root: { w: 0, h: 0 }, notch: { w: 0, h: 0 } }
    const apply = () => {
      const { w: W, h: H } = sizes.root
      const { w: nw, h: nh } = sizes.notch
      if (!W || !H || !nw || !nh) {
        // the notch is hidden at this breakpoint: a plain rounded card
        root.style.removeProperty("--card-clip")
        root.removeAttribute("data-cut")
        return
      }
      const cs = getComputedStyle(root)
      const R = parseFloat(cs.borderTopLeftRadius) || 0
      let fillet = parseFloat(cs.getPropertyValue("--fillet")) || 24
      // A pill in the notch (a button, a tab) gets a notch that curves concentrically around it, so the gap between the
      // two is the same all the way round: the notch's inner curve is then half the notch's height.
      if (isPill(notchNode.firstElementChild)) fillet = nh / 2
      root.style.setProperty("--card-clip", `path('${cardPath(W, H, R, nw, nh, fillet, notchPosition)}')`)
      root.setAttribute("data-cut", "")
    }
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === root) sizes.root = boxOf(entry)
        else if (entry.target === notchNode) sizes.notch = boxOf(entry)
      }
      apply()
    })
    ro.observe(root)
    ro.observe(notchNode)
    return () => {
      ro.disconnect()
      root.style.removeProperty("--card-clip")
      root.removeAttribute("data-cut")
    }
    // the observer reports every change of size (a different label, a larger font, a wrapped title), so the notch's
    // content is not a dependency: only whether there is a notch element, and where it sits
  }, [notchPosition, hasNotch])

  const notchEl = notch ? (
    <div
      ref={notchRef}
      className={cn(styles.notch, "flex items-center", positions[notchPosition], notchTight && styles.tight, notchClassName)}
    >
      {notch}
    </div>
  ) : null
  return (
    <div
      ref={rootRef}
      className={cn(styles.root, radius === "md" && styles.md, tones[tone], radii[radius], className)}
      style={{ "--notch-bg": notchBg[notchTone], ...style } as CSSProperties}
      {...rest}
    >
      {/* Top notches hold titles, so they come first for screen readers; bottom notches hold actions and come last.
          The notch is absolutely positioned, so DOM order does not change the layout. */}
      {notch && notchPosition.startsWith("top") ? notchEl : null}
      {children}
      {notch && notchPosition.startsWith("bottom") ? notchEl : null}
    </div>
  )
}
