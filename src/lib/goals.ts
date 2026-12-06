import type { Goal } from "@/types/circle"

/** Display text for a Quran.Foundation reading goal (pure, shared by the page, the dialog and the fixtures). */

const unitLabel = { min: "minutes", pages: "pages", ayahs: "ayahs" } as const

export function goalTitle(goal: Goal) {
  if (goal.type === "QURAN_RANGE") return "Read your daily passage"
  return `Read ${goal.target} ${unitLabel[goal.unit]} a day`
}

/** "12 of 20 min today" / "Today: 2:1–2:5" */
export function goalSummary(goal: Goal) {
  if (goal.type === "QURAN_RANGE") {
    return goal.ranges.length ? `Today: ${goal.ranges.map((r) => r.replace("-", "–")).join(", ")}` : "Keep going"
  }
  const short = goal.unit === "min" ? "min" : "pages"
  return `${goal.read} of ${goal.target} ${short} today`
}

export const goalPercent = (goal: Goal) => Math.min(100, Math.round(goal.progress * 100))
