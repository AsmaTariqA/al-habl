import type { HTMLAttributes } from "react"
import { cn } from "./cn"

/**
 * Static status / metadata label (Private, Public, 12 day streak, lens name).
 * Not interactive: no hover, no pointer cursor, smaller than Button.
 * Anything clickable should be a Button, not a Chip.
 *
 * The mockups show white text on gold here, which fails contrast (2.3:1), so ink is used.
 * The paper tone uses the darker "gold text on paper" token for the same reason.
 */
type Tone = "gold" | "paper"
type Size = "sm" | "md"

export type ChipProps = HTMLAttributes<HTMLSpanElement> & {
  tone?: Tone
  size?: Size
  caps?: boolean
}

const tones: Record<Tone, string> = {
  gold: "bg-ds-gold text-ds-ink",
  paper: "bg-ds-paper text-ds-gold-text",
}

const sizes: Record<Size, string> = {
  sm: "h-7 px-3 text-xs",
  md: "h-11 px-5 text-sm",
}

export function Chip({ tone = "gold", size = "sm", caps = false, className, ...rest }: ChipProps) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full font-semibold whitespace-nowrap",
        caps && "uppercase tracking-[0.06em]",
        tones[tone],
        sizes[size],
        className
      )}
      {...rest}
    />
  )
}
