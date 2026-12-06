import type { HTMLAttributes } from "react"
import { AvatarImage } from "./AvatarImage"
import { cn } from "./cn"

/**
 * Circular identity mark: the profile "A", and member rows (ringed paper / ringed gold).
 * `ringed` draws a 2px ring in the opposite tone, as in the members list.
 * Status meaning (reflected / offline) belongs to the caller, not this component.
 */
type Tone = "paper" | "gold"
type Size = "md" | "lg"

export type AvatarProps = Omit<HTMLAttributes<HTMLSpanElement>, "children"> & {
  name?: string
  src?: string
  tone?: Tone
  size?: Size
  ringed?: boolean
}

const sizes: Record<Size, string> = {
  md: "h-9 w-9 text-sm",
  lg: "h-[70px] w-[70px] text-4xl",
}

const tones: Record<Tone, { fill: string; ring: string }> = {
  paper: { fill: "bg-ds-paper text-ds-gold-text", ring: "ring-ds-gold" },
  gold: { fill: "bg-ds-gold text-ds-ink", ring: "ring-ds-paper" },
}

export function Avatar({ name = "", src, tone = "paper", size = "md", ringed = false, className, ...rest }: AvatarProps) {
  const t = tones[tone]
  const initial = name.trim().charAt(0).toUpperCase()
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold",
        sizes[size],
        t.fill,
        ringed && cn("ring-2", t.ring),
        className
      )}
      {...rest}
    >
      {src ? (
        <AvatarImage key={src} src={src} name={name} fallback={initial} />
      ) : (
        <span aria-hidden={name ? undefined : true}>{initial}</span>
      )}
    </span>
  )
}
