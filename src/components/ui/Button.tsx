import Link from "next/link"
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react"
import { cn } from "./cn"

/**
 * Action button. Pill, bold label, ink text on gold (never white on gold).
 *
 * `icon` renders inside a dark circular badge: the mockups' "Log in",
 * "Enter the circle" and "Sign in with Quran.Foundation" buttons.
 * Chip is deliberately a different component: smaller and not clickable.
 */
type Variant = "primary" | "outline" | "ink"
type Size = "sm" | "md" | "lg"

type Shared = {
  variant?: Variant
  size?: Size
  icon?: ReactNode
  iconPosition?: "start" | "end"
  /**
   * Fill the row. `"phone"` does so only below 640px: a stack of equal-width buttons on a phone instead of ragged pills
   * that wrap (with an end icon the label then sits left and the icon badge at the far end).
   */
  block?: boolean | "phone"
  children: ReactNode
  className?: string
}

export type ButtonProps = Shared &
  (
    | ({ href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "className" | "children">)
    | ({ href?: undefined } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">)
  )

const sizes: Record<Size, { box: string; badge: string; start: string; end: string }> = {
  sm: { box: "h-9 px-4 text-sm pointer-coarse:h-11", badge: "h-6 w-6", start: "pl-1.5", end: "pr-1.5" },
  md: { box: "h-12 px-6 text-base", badge: "h-8 w-8", start: "pl-2", end: "pr-2" },
  lg: { box: "h-16 px-6 text-xl", badge: "h-12 w-12", start: "pl-2", end: "pr-2" },
}

const variants: Record<Variant, string> = {
  primary: "bg-ds-gold text-ds-ink hover:bg-ds-gold-hover",
  outline: "border-2 border-current bg-transparent hover:bg-[color-mix(in_srgb,currentColor_12%,transparent)]",
  /* the action on a gold surface (where a gold button would disappear) */
  ink: "bg-ds-ink text-ds-paper hover:bg-ds-charcoal",
}

export function Button(props: ButtonProps) {
  const { variant = "primary", size = "md", icon, iconPosition = "start", block = false, className, children, ...rest } = props
  const s = sizes[size]
  // a variant utility (max-sm:) is generated after the plain justify-center, so it wins below 640px without a clash
  const spread = icon && iconPosition === "end" && block === "phone" ? "max-sm:justify-between" : null

  const classes = cn(
    "ds-focus group inline-flex shrink-0 items-center justify-center gap-3 rounded-full font-semibold whitespace-nowrap no-underline",
    "transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50",
    s.box,
    icon ? (iconPosition === "start" ? s.start : s.end) : null,
    block === "phone" ? "max-sm:w-full" : block ? "w-full" : null,
    spread,
    variants[variant],
    className
  )

  const badge = icon ? (
    <span className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-ds-ink text-ds-gold transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none", s.badge)}>
      {icon}
    </span>
  ) : null

  const content = (
    <>
      {iconPosition === "start" && badge}
      <span>{children}</span>
      {iconPosition === "end" && badge}
    </>
  )

  if (rest.href !== undefined) {
    const { href, ...anchor } = rest as AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
    return (
      <Link href={href} className={classes} {...anchor}>
        {content}
      </Link>
    )
  }

  const { type = "button", ...button } = rest as ButtonHTMLAttributes<HTMLButtonElement>
  return (
    <button type={type} className={classes} {...button}>
      {content}
    </button>
  )
}
