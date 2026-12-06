import Link from "next/link"
import type { AnchorHTMLAttributes, HTMLAttributes, ReactNode } from "react"
import { cn } from "./cn"

/**
 * Dark pill that holds navigation: landing nav (links + login + theme toggle)
 * and the circle top bar (Circle / Chat / Members). Primitive only; the
 * app's actual nav is wired up in a later step.
 *
 * Children are laid out in a row: NavPillLink items, plus any Button/IconButton.
 */
type Size = "md" | "lg"

export type NavPillProps = HTMLAttributes<HTMLElement> & {
  size?: Size
  label: string
}

const sizes: Record<Size, string> = {
  md: "min-h-16 gap-6 px-8",
  lg: "min-h-16 gap-3 px-3 md:min-h-[84px] md:gap-8 md:px-8",
}

export function NavPill({ size = "md", label, className, children, ...rest }: NavPillProps) {
  return (
    <nav
      aria-label={label}
      className={cn("flex items-center rounded-full bg-ds-card text-ds-text-on-card shadow-[var(--ds-shadow-card)]", sizes[size], className)}
      {...rest}
    >
      {children}
    </nav>
  )
}

export type NavPillLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "children"> & {
  href: string
  active?: boolean
  icon?: ReactNode
  children: ReactNode
}

export function NavPillLink({ href, active = false, icon, children, className, ...rest }: NavPillLinkProps) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "ds-focus inline-flex min-h-11 items-center rounded-full px-1 text-lg font-medium whitespace-nowrap text-inherit no-underline hover:text-ds-accent-text",
        className
      )}
      {...rest}
    >
      <span
        className={cn(
          "inline-flex items-center gap-3 border-b-[3px] pb-1",
          active ? "border-ds-gold" : "border-transparent"
        )}
      >
        {icon}
        {children}
      </span>
    </Link>
  )
}
