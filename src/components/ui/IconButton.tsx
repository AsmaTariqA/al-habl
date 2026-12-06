import type { ButtonHTMLAttributes, ReactNode } from "react"
import { cn } from "./cn"

/**
 * Circular icon-only control: theme toggle, profile, search submit, close, kebab menu.
 * `label` is required because it is the accessible name.
 */
type Variant = "ink" | "paper" | "gold" | "outline" | "ghost"
type Size = "sm" | "md" | "lg"

export type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "aria-label"> & {
  label: string
  children: ReactNode
  variant?: Variant
  size?: Size
}

const variants: Record<Variant, string> = {
  ink: "bg-ds-ink text-ds-paper hover:bg-ds-charcoal",
  paper: "bg-ds-paper text-ds-ink hover:bg-ds-white",
  gold: "bg-ds-gold text-ds-ink hover:bg-ds-gold-hover",
  outline: "border-2 border-current bg-transparent text-ds-gold hover:bg-[color-mix(in_srgb,currentColor_12%,transparent)]",
  ghost: "bg-transparent text-current hover:bg-[color-mix(in_srgb,currentColor_12%,transparent)]",
}

const sizes: Record<Size, string> = {
  sm: "h-8 w-8 pointer-coarse:h-11 pointer-coarse:w-11",
  md: "h-11 w-11",
  lg: "h-16 w-16",
}

export function IconButton({ label, children, variant = "ink", size = "md", className, type = "button", ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cn(
        "ds-focus inline-flex shrink-0 items-center justify-center rounded-full transition-colors duration-150",
        "disabled:pointer-events-none disabled:opacity-50",
        sizes[size],
        variants[variant],
        className
      )}
      {...rest}
    >
      {children}
    </button>
  )
}
