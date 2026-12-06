import { forwardRef } from "react"
import type { TextareaHTMLAttributes } from "react"
import { cn } from "./cn"

/**
 * Multi-line field with the same pill language as Input ("What will your circle study?").
 * Always pass `aria-label` (or an associated label).
 */
export type TextareaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> & {
  tone?: "light" | "dark" | "nested"
  className?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { tone = "light", className, ...rest },
  ref
) {
  return (
    <textarea
      ref={ref}
      className={cn(
        "ds-focus min-h-24 w-full resize-none rounded-ds-inner px-5 py-3 text-base outline-none",
        tone === "light"
          ? "bg-ds-white text-ds-ink placeholder:text-ds-muted"
          : tone === "nested"
            ? "bg-ds-card-nested text-ds-text-on-card placeholder:text-ds-muted-on-card"
            : "bg-ds-ink text-ds-paper placeholder:text-ds-muted-on-card",
        className
      )}
      {...rest}
    />
  )
})
