import type { ReactNode } from "react"
import { cn } from "./cn"
import { ChevronDownIcon } from "./icons"

/**
 * Collapsible row (FAQ items; later: collapsed sub-questions, "Go Deeper" excerpts).
 * Built on native <details>, so keyboard and screen-reader behavior come for free.
 *
 * tone  default / gold = filled rows with a dot (the mockup's FAQ rows)
 */
type Tone = "default" | "gold"
type Size = "md" | "lg"

export type DisclosureProps = {
  title: ReactNode
  children: ReactNode
  tone?: Tone
  size?: Size
  defaultOpen?: boolean
  className?: string
}

const tones: Record<Tone, { box: string; dot: string | null }> = {
  default: { box: "rounded-ds-inner bg-ds-card-nested text-ds-text-on-card", dot: "bg-ds-border" },
  gold: { box: "rounded-ds-inner bg-ds-gold text-ds-ink", dot: "bg-ds-paper" },
}

const sizes: Record<Size, string> = {
  md: "min-h-14 px-5 text-base",
  lg: "min-h-[100px] px-8 text-xl",
}

export function Disclosure({ title, children, tone = "default", size = "md", defaultOpen, className }: DisclosureProps) {
  const t = tones[tone]
  return (
    <details data-accordion open={defaultOpen} className={cn("group", t.box, className)}>
      <summary
        className={cn(
          "ds-focus flex cursor-pointer list-none items-center gap-4 py-3 [&::-webkit-details-marker]:hidden",
          "rounded-ds-inner font-bold",
          sizes[size]
        )}
      >
        {t.dot ? (
          <span
            aria-hidden="true"
            className={cn("h-3 w-3 shrink-0 rounded-full transition-colors duration-300", t.dot, "group-open:bg-ds-accent")}
          />
        ) : null}
        <span className="flex-1">{title}</span>
        <ChevronDownIcon size={22} className="shrink-0 transition-transform duration-300 group-open:rotate-180 group-open:text-ds-accent-text" />
      </summary>
      <div
        data-accordion-body
        className={cn(
          "ds-reveal text-base",
          size === "lg" ? "pb-6 pl-[3.75rem] pr-8" : "pb-5 pl-12 pr-5"
        )}
      >
        {children}
      </div>
    </details>
  )
}
