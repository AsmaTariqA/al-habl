import type { ActivityStat, StreakRecord } from "@/types/circle"

/**
 * Reading metrics for the Profile, computed from Quran.Foundation streaks and activity days (pure, so the
 * page, the fixtures and any test share one definition). All dates are YYYY-MM-DD in the user's timezone.
 */

export const WEEKS = 12
const DAY_MS = 86_400_000

export type HeatCell = { date: string; seconds: number; pages: number; verses: number; level: 0 | 1 | 2 | 3 | 4; future: boolean }

export type ActivityMetrics = {
  currentStreak: number
  longestStreak: number
  streaks: StreakRecord[]
  /** the last seven days, oldest first */
  week: Array<{ key: string; label: string; active: boolean }>
  windowDays: number
  activeDays: number
  consistency: number // 0-100: active days / days in the window
  totalSeconds: number
  totalPages: number
  totalVerses: number
  avgSecondsPerActiveDay: number
  bestDay: { date: string; seconds: number } | null
  thisWeekSeconds: number
  lastWeekSeconds: number
  /** columns of 7 cells (Mon-Sun), oldest week first */
  heatmap: HeatCell[][]
  /** seconds read in each of the last WEEKS weeks, oldest first */
  weekly: number[]
}

const parse = (key: string) => {
  const [y, m, d] = key.split("-").map(Number)
  return new Date(y, m - 1, d)
}
const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
const addDays = (d: Date, n: number) => {
  const copy = new Date(d)
  copy.setDate(copy.getDate() + n)
  return copy
}
/** Monday = 0 ... Sunday = 6 */
const weekday = (d: Date) => (d.getDay() + 6) % 7

export function buildActivityMetrics(input: {
  todayKey: string
  stats: ActivityStat[]
  streaks: StreakRecord[]
  currentStreak: number
  longestStreak: number
}): ActivityMetrics {
  const today = parse(input.todayKey)
  const byDate = new Map(input.stats.map((s) => [s.date, s]))
  const active = (date: string) => (byDate.get(date)?.seconds ?? 0) > 0 || (byDate.get(date)?.pages ?? 0) > 0 || (byDate.get(date)?.verses ?? 0) > 0

  // heatmap: WEEKS columns ending with the current week (Monday-first)
  const thisMonday = addDays(today, -weekday(today))
  const firstMonday = addDays(thisMonday, -(WEEKS - 1) * 7)
  const windowStart = keyOf(firstMonday)
  const inWindow = input.stats.filter((s) => s.date >= windowStart && s.date <= input.todayKey)
  const maxSeconds = Math.max(0, ...inWindow.map((s) => s.seconds))
  const level = (seconds: number): HeatCell["level"] => {
    if (seconds <= 0 || maxSeconds <= 0) return 0
    const r = seconds / maxSeconds
    return r > 0.75 ? 4 : r > 0.5 ? 3 : r > 0.25 ? 2 : 1
  }
  const heatmap: HeatCell[][] = Array.from({ length: WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = keyOf(addDays(firstMonday, w * 7 + d))
      const s = byDate.get(date)
      const seconds = s?.seconds ?? 0
      return { date, seconds, pages: s?.pages ?? 0, verses: s?.verses ?? 0, level: level(seconds), future: date > input.todayKey }
    }),
  )

  const weekly = heatmap.map((col) => col.reduce((sum, c) => sum + c.seconds, 0))
  const windowDays = Math.max(1, Math.round((today.getTime() - firstMonday.getTime()) / DAY_MS) + 1)
  const activeDays = inWindow.filter((s) => active(s.date)).length
  const totalSeconds = inWindow.reduce((n, s) => n + s.seconds, 0)
  const best = inWindow.reduce<ActivityMetrics["bestDay"]>((b, s) => (s.seconds > (b?.seconds ?? 0) ? { date: s.date, seconds: s.seconds } : b), null)

  const sevenDays = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, -(6 - i))
    const key = keyOf(day)
    return { key, label: day.toLocaleDateString("en-US", { weekday: "long" }), active: active(key) }
  })

  return {
    currentStreak: input.currentStreak,
    longestStreak: input.longestStreak,
    streaks: input.streaks,
    week: sevenDays,
    windowDays,
    activeDays,
    consistency: Math.round((activeDays / windowDays) * 100),
    totalSeconds,
    totalPages: Math.round(inWindow.reduce((n, s) => n + s.pages, 0) * 10) / 10,
    totalVerses: inWindow.reduce((n, s) => n + s.verses, 0),
    avgSecondsPerActiveDay: activeDays ? Math.round(totalSeconds / activeDays) : 0,
    bestDay: best,
    thisWeekSeconds: weekly[WEEKS - 1] ?? 0,
    lastWeekSeconds: weekly[WEEKS - 2] ?? 0,
    heatmap,
    weekly,
  }
}

/** 4500 -> "1h 15m", 600 -> "10m", 0 -> "0m" */
export function formatDuration(seconds: number) {
  const minutes = Math.round(seconds / 60)
  if (minutes < 60) return `${minutes}m`
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m ? `${h}h ${m}m` : `${h}h`
}

export function formatShortDate(key: string) {
  return parse(key).toLocaleDateString("en-US", { month: "short", day: "numeric" })
}
