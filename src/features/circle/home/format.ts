export function formatTime(seconds: number) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00"
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  return `${mins}:${secs.toString().padStart(2, "0")}`
}

export function timeAgo(isoDate: string, now = Date.now()) {
  const minutes = Math.max(Math.floor((now - new Date(isoDate).getTime()) / 60_000), 0)
  if (minutes < 1) return "Just now"
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

/** "today" | "yesterday" | a weekday label, by the reader's local calendar day. */
export function dayLabel(isoDate: string, now = new Date()) {
  const d = new Date(isoDate)
  if (d.toDateString() === now.toDateString()) return "Today"
  if (d.toDateString() === new Date(now.getTime() - 86_400_000).toDateString()) return "Yesterday"
  return d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })
}
