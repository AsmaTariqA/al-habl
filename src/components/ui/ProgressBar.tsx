import { cn } from "./cn"

/** Goal progress: gold fill on a paper (light) / ink (dark) track, 8px pill. */
export type ProgressBarProps = {
  value: number
  label: string
  className?: string
}

export function ProgressBar({ value, label, className }: ProgressBarProps) {
  const pct = Math.max(0, Math.min(100, value))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-ds-card-nested", className)}
    >
      <div className="h-full rounded-full bg-ds-gold" style={{ width: `${pct}%` }} />
    </div>
  )
}
