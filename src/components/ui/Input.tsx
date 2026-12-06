import { forwardRef } from "react"
import type { InputHTMLAttributes, ReactNode } from "react"
import { cn } from "./cn"

/**
 * Pill text field ("Ask here", "Search circles by name…", "Paste invite link or code…").
 * `action` is an optional control inside the right end (e.g. a search IconButton).
 * Always pass `aria-label` (or an associated label) since the mockups show no visible label.
 */
type Tone = "light" | "dark" | "gold"

export type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & {
  tone?: Tone
  action?: ReactNode
  className?: string
}

const tones: Record<Tone, { box: string; field: string }> = {
  light: {
    box: "bg-ds-white text-ds-ink",
    field: "placeholder:text-ds-muted",
  },
  dark: {
    box: "bg-ds-ink text-ds-paper",
    field: "placeholder:text-ds-muted-on-card",
  },
  gold: {
    box: "bg-ds-gold text-ds-ink",
    field: "placeholder:text-[color-mix(in_srgb,var(--ds-ink)_75%,transparent)]",
  },
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { tone = "light", action, className, ...rest },
  ref
) {
  const t = tones[tone]
  return (
    <div
      className={cn(
        "ds-focus-within flex h-12 items-center gap-2 rounded-full pl-5",
        action ? "pr-1.5" : "pr-5",
        t.box,
        className
      )}
    >
      <input
        ref={ref}
        // w-0: a text field's own default width (about 20 characters) must not count toward the row's minimum width,
        // or a field next to a button forces its tile wider than a phone's column
        className={cn("h-full w-0 min-w-0 flex-1 bg-transparent text-base outline-none", t.field)}
        {...rest}
      />
      {action}
    </div>
  )
})
