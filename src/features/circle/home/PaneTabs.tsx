"use client"

import { cn } from "@/components/ui"

/**
 * The tabs that sit in a pane's notch. The notch is a cut-out, so what it holds sits on the PAGE (paper in light,
 * near-black in dark): text uses the page colour, not the card's.
 */
export type PaneTab<K extends string> = { key: K; label: string; count?: number }

export function PaneTabs<K extends string>({
  label,
  tabs,
  value,
  onChange,
  idPrefix,
}: {
  label: string
  tabs: Array<PaneTab<K>>
  value: K
  onChange: (key: K) => void
  idPrefix: string
}) {
  return (
    <div role="tablist" aria-label={label} className="flex w-max flex-nowrap items-center gap-1 text-ds-text">
      {tabs.map((t) => {
        const active = t.key === value
        return (
          <button
            key={t.key}
            id={`${idPrefix}-tab-${t.key}`}
            type="button"
            role="tab"
            aria-selected={active}
            aria-controls={`${idPrefix}-panel-${t.key}`}
            onClick={() => onChange(t.key)}
            className={cn(
              "ds-focus inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-3 text-sm font-semibold transition-colors sm:px-4 sm:text-base",
              active ? "bg-ds-gold text-ds-ink" : "text-ds-text hover:bg-[color-mix(in_srgb,var(--ds-text)_10%,transparent)]"
            )}
          >
            {t.label}
            {t.count !== undefined && t.count > 0 ? (
              <span className={cn("ds-caption rounded-full px-1.5 tabular-nums", active ? "bg-ds-ink/15" : "bg-[color-mix(in_srgb,var(--ds-text)_12%,transparent)]")}>{t.count}</span>
            ) : null}
          </button>
        )
      })}
    </div>
  )
}
