"use client"

import { ArrowRightIcon, Button, Card, Chip, cn } from "@/components/ui"
import { formatDuration, formatShortDate, type ActivityMetrics, type HeatCell } from "@/lib/activity-metrics"
import { Skeleton } from "./parts"

/**
 * Streaks & activity: the user's Quran reading over the last 12 weeks, from Quran.Foundation's streaks and
 * activity-days APIs (docs/design-review.md). Presentational: `metrics` comes from buildActivityMetrics().
 */

const LEVEL: Record<HeatCell["level"], string> = {
  0: "bg-ds-card",
  1: "bg-ds-gold/25",
  2: "bg-ds-gold/50",
  3: "bg-ds-gold/75",
  4: "bg-ds-gold",
}

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`
}

function weekDelta(thisWeek: number, lastWeek: number) {
  if (thisWeek === 0 && lastWeek === 0) return "No reading logged this week yet"
  const diff = thisWeek - lastWeek
  if (Math.abs(diff) < 30) return "About the same as last week"
  return `${formatDuration(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than last week`
}

function cellTitle(c: HeatCell) {
  const day = formatShortDate(c.date)
  if (c.future) return day
  if (c.seconds <= 0 && c.pages <= 0) return `${day}: no reading`
  return `${day}: ${formatDuration(c.seconds)}, ${plural(Math.round(c.pages * 10) / 10, "page")}, ${plural(c.verses, "ayah")}`
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-ds-inner bg-ds-text-on-card/10 flex flex-col gap-1 p-5">
      <p className="ds-caption font-semibold uppercase tracking-[0.06em] text-ds-muted-on-card">{label}</p>
      <p className="ds-display-md text-ds-accent-text">{value}</p>
      <p className="ds-small text-ds-muted-on-card">{note}</p>
    </div>
  )
}

/** The compact card on the Profile page: the four numbers that matter, and a way into the full view. */
export function ActivitySummary({ metrics, loading, onOpen }: { metrics: ActivityMetrics | null; loading: boolean; onOpen: () => void }) {
  const m = metrics
  const longestRun = m?.streaks.find((s) => s.days === m.longestStreak && s.days > 0)
  const tiles = m
    ? [
        { label: "Current streak", value: plural(m.currentStreak, "day"), note: m.currentStreak > 0 ? "In a row" : "Read today to start" },
        { label: "Longest streak", value: plural(m.longestStreak, "day"), note: longestRun ? `${formatShortDate(longestRun.start_date)} to ${formatShortDate(longestRun.end_date)}` : "Personal best" },
        { label: "Active days", value: `${m.activeDays} of ${m.windowDays}`, note: `${m.consistency}% consistency` },
        { label: "Time read", value: formatDuration(m.totalSeconds), note: `This week: ${formatDuration(m.thisWeekSeconds)}` },
      ]
    : []
  return (
    <Card className="flex flex-col gap-4 p-5 sm:p-6" role="region" aria-labelledby="activity-title" aria-busy={loading}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="activity-title" className="ds-display-md">
            Streaks &amp; activity
          </h2>
          <p className="ds-small text-ds-muted-on-card">Your Quran reading over the last 12 weeks.</p>
        </div>
        <Button size="md" icon={<ArrowRightIcon size={18} />} iconPosition="end" onClick={onOpen} disabled={loading || !m}>
          View full activity
        </Button>
      </div>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {loading || !m
          ? [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-[5.25rem] !rounded-ds-inner" />)
          : tiles.map((t) => (
              <div key={t.label} className="rounded-ds-inner bg-ds-card-nested px-4 py-3">
                <dt className="ds-caption font-semibold uppercase tracking-[0.06em] text-ds-muted-on-card">{t.label}</dt>
                <dd className="ds-display-sm text-ds-accent-text">{t.value}</dd>
                <dd className="ds-caption text-ds-muted-on-card">{t.note}</dd>
              </div>
            ))}
      </dl>
    </Card>
  )
}

/** The full view, shown in a dialog: stats, the 12-week reading calendar, weekly time, and streak history. */
export function ActivityDetails({ metrics }: { metrics: ActivityMetrics }) {
  const m = metrics
  const longestRun = m.streaks.find((s) => s.days === m.longestStreak && s.days > 0)
  const maxWeek = Math.max(1, ...m.weekly)
  const history = m.streaks.slice(0, 5)

  return (
    <div className="flex flex-col gap-4">
      <p role="status" className="ds-body self-start rounded-full bg-ds-gold px-4 py-2 font-semibold text-ds-ink">
        {weekDelta(m.thisWeekSeconds, m.lastWeekSeconds)}
      </p>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat
          label="Current streak"
          value={plural(m.currentStreak, "day")}
          note={m.currentStreak > 0 ? "In a row. Keep it going." : "Read an ayah today to start one."}
        />
        <Stat
          label="Longest streak"
          value={plural(m.longestStreak, "day")}
          note={longestRun ? `${formatShortDate(longestRun.start_date)} to ${formatShortDate(longestRun.end_date)}` : "Your personal best"}
        />
        <Stat label="Active days" value={`${m.activeDays} of ${m.windowDays}`} note={`${m.consistency}% consistency`} />
        <Stat label="Time read" value={formatDuration(m.totalSeconds)} note={`This week: ${formatDuration(m.thisWeekSeconds)}`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.8fr_1fr] lg:gap-5">
        <div className="rounded-ds-inner bg-ds-text-on-card/10 flex flex-col gap-4 p-5 sm:p-6">
          <h3 className="ds-display-sm">Reading calendar</h3>

          <div className="flex gap-2">
            <div aria-hidden="true" className="grid auto-rows-[1.5rem] gap-1 pr-1 text-right sm:auto-rows-[1.75rem] sm:gap-1.5">
              {["M", "", "W", "", "F", "", ""].map((d, i) => (
                <span key={i} className="ds-caption flex items-center justify-end text-ds-muted-on-card">
                  {d}
                </span>
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <div
                role="img"
                aria-label={`Reading calendar for the last 12 weeks: ${plural(m.activeDays, "active day")}`}
                className="grid grid-flow-col gap-1 sm:gap-1.5"
                style={{ gridTemplateColumns: `repeat(${m.heatmap.length}, minmax(0, 1fr))` }}
              >
                {m.heatmap.map((week) => (
                  <div key={week[0].date} className="grid grid-rows-7 gap-1 sm:gap-1.5">
                    {week.map((c) => (
                      <span
                        key={c.date}
                        title={cellTitle(c)}
                        className={cn("block h-6 w-full rounded-[5px] sm:h-7 sm:rounded-md", c.future ? "bg-transparent" : LEVEL[c.level])}
                      />
                    ))}
                  </div>
                ))}
              </div>
              <div
                aria-hidden="true"
                className="mt-3 grid items-end gap-1 sm:gap-1.5"
                style={{ gridTemplateColumns: `repeat(${m.weekly.length}, minmax(0, 1fr))`, height: "3rem" }}
              >
                {m.weekly.map((seconds, i) => (
                  <span
                    key={i}
                    title={`${formatDuration(seconds)} read`}
                    className={cn("w-full rounded-sm", seconds > 0 ? "bg-ds-gold/70" : "bg-ds-card")}
                    style={{ height: `${Math.max(8, (seconds / maxWeek) * 100)}%` }}
                  />
                ))}
              </div>
              <div className="ds-caption mt-1 flex justify-between text-ds-muted-on-card">
                <span>12 weeks ago</span>
                <span>Weekly time</span>
                <span>This week</span>
              </div>
            </div>
          </div>

          <div className="ds-caption flex items-center justify-end gap-2 text-ds-muted-on-card" aria-hidden="true">
            Less
            {([0, 1, 2, 3, 4] as const).map((l) => (
              <span key={l} className={cn("h-3.5 w-3.5 rounded-[4px]", LEVEL[l])} />
            ))}
            More
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-ds-border pt-4 sm:grid-cols-4">
            {[
              { label: "Pages read", value: String(m.totalPages) },
              { label: "Ayahs read", value: String(m.totalVerses) },
              { label: "Average per active day", value: formatDuration(m.avgSecondsPerActiveDay) },
              { label: "Best day", value: m.bestDay ? `${formatDuration(m.bestDay.seconds)} · ${formatShortDate(m.bestDay.date)}` : "None yet" },
            ].map((s) => (
              <div key={s.label}>
                <dt className="ds-caption text-ds-muted-on-card">{s.label}</dt>
                <dd className="ds-title">{s.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="rounded-ds-inner bg-ds-text-on-card/10 flex flex-col gap-3 p-5 sm:p-6">
          <h3 className="ds-display-sm">Streak history</h3>
          {history.length === 0 ? (
            <p className="ds-body text-ds-muted-on-card">No streaks yet. Read an ayah today to start your first one.</p>
          ) : (
            <ul className="flex list-none flex-col gap-2">
              {history.map((s) => (
                <li key={s.id || s.start_date} className="flex items-center justify-between gap-3 rounded-ds-inner bg-ds-card px-4 py-3">
                  <div>
                    <p className="ds-title">{plural(s.days, "day")}</p>
                    <p className="ds-caption text-ds-muted-on-card">
                      {formatShortDate(s.start_date)} to {s.status === "ACTIVE" ? "today" : formatShortDate(s.end_date)}
                    </p>
                  </div>
                  <Chip tone={s.status === "ACTIVE" ? "gold" : "paper"}>{s.status === "ACTIVE" ? "Active" : "Ended"}</Chip>
                </li>
              ))}
            </ul>
          )}
          {m.streaks.length > 0 ? (
            <dl className="mt-auto grid grid-cols-2 gap-3 border-t border-ds-border pt-4">
              <div>
                <dt className="ds-caption text-ds-muted-on-card">Streaks on record</dt>
                <dd className="ds-title">{m.streaks.length}</dd>
              </div>
              <div>
                <dt className="ds-caption text-ds-muted-on-card">Average length</dt>
                <dd className="ds-title">{plural(Math.round(m.streaks.reduce((n, x) => n + x.days, 0) / m.streaks.length), "day")}</dd>
              </div>
            </dl>
          ) : null}
        </div>
      </div>
    </div>
  )
}
