"use client"

import { useEffect, useState } from "react"
import { Button, Input, Modal, cn } from "@/components/ui"
import { CUSTOM_GOAL_MAX } from "@/lib/custom-goals"
import type { GoalInput } from "@/lib/qf-api"
import type { Goal } from "@/types/circle"
import { FieldLabel, FormError, ModalPanel } from "../parts"

/**
 * Add a goal, or edit the Quran reading goal.
 *
 * Two kinds of goal live here:
 *  - a reading goal (minutes or pages a day), kept by Quran.Foundation, which tracks it. A user can have only ONE of
 *    these, so once it exists the dialog offers only "Your own" when adding, and edits the reading goal when editing.
 *    QURAN_TIME amounts are minutes here and seconds on the wire; an empty duration makes it a daily goal.
 *  - "Your own": any goal in the user's own words. Not tracked; it is kept on this device (lib/custom-goals.ts).
 */
type Kind = GoalInput["type"] | "CUSTOM"
const KINDS: Array<{ key: Kind; label: string; unit: string; max: number }> = [
  { key: "QURAN_TIME", label: "Minutes a day", unit: "minutes", max: 600 },
  { key: "QURAN_PAGES", label: "Pages a day", unit: "pages", max: 100 },
  { key: "CUSTOM", label: "Your own", unit: "", max: 0 },
]

export type EstimateDay = { date: string; amount: string }

function toInput(kind: Exclude<Kind, "CUSTOM">, amount: number, duration: number | undefined): GoalInput {
  return { type: kind, amount: kind === "QURAN_TIME" ? Math.round(amount * 60) : amount, duration }
}

function dayLabel(iso: string) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-US", { weekday: "short" })
}

function amountLabel(amount: string) {
  // a range such as "1:5-1:7" reads better with an en dash
  return /^\d+:\d+/.test(amount) ? amount.replace("-", " – ") : amount
}

function GoalForm({
  onClose,
  goal,
  hasReadingGoal,
  onSave,
  onAddCustom,
  onDelete,
  loadEstimate,
}: {
  onClose: () => void
  /** the existing reading goal when editing, null when adding */
  goal: Goal | null
  /** a reading goal already exists, so a second one can't be added */
  hasReadingGoal: boolean
  onSave: (input: GoalInput) => Promise<void>
  onAddCustom: (title: string) => void
  onDelete: () => Promise<void>
  loadEstimate: (input: GoalInput) => Promise<EstimateDay[]>
}) {
  const editing = goal !== null
  const kinds = editing ? KINDS.filter((k) => k.key !== "CUSTOM") : hasReadingGoal ? KINDS.filter((k) => k.key === "CUSTOM") : KINDS
  const initialKind: Kind = editing ? (goal.type === "QURAN_PAGES" ? "QURAN_PAGES" : "QURAN_TIME") : kinds[0].key
  const [kind, setKind] = useState<Kind>(initialKind)
  const [amount, setAmount] = useState(goal && goal.type !== "QURAN_RANGE" ? String(goal.target) : "10")
  const [duration, setDuration] = useState("")
  const [title, setTitle] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [estimate, setEstimate] = useState<EstimateDay[]>([])

  const custom = kind === "CUSTOM"
  const spec = KINDS.find((k) => k.key === kind)!
  const amountNumber = Number(amount)
  const durationNumber = duration.trim() ? Number(duration) : undefined
  const amountOk = Number.isFinite(amountNumber) && amountNumber >= 1 && amountNumber <= spec.max
  const durationOk = durationNumber === undefined || (Number.isInteger(durationNumber) && durationNumber >= 1 && durationNumber <= 365)

  // a short, debounced preview from QF's timeline estimate; it simply stays empty if the API has nothing
  useEffect(() => {
    if (kind === "CUSTOM" || !amountOk || !durationOk) return
    let cancelled = false
    const timer = window.setTimeout(async () => {
      try {
        const week = await loadEstimate(toInput(kind, amountNumber, durationNumber))
        if (!cancelled) setEstimate(week.slice(0, 7))
      } catch {
        if (!cancelled) setEstimate([])
      }
    }, 500)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [kind, amountNumber, durationNumber, amountOk, durationOk, loadEstimate])

  async function save() {
    if (kind === "CUSTOM") {
      if (!title.trim()) return setError("Write your goal first, for example “Memorise Surah Al-Mulk”.")
      onAddCustom(title)
      onClose()
      return
    }
    if (!amountOk) return setError(`Choose between 1 and ${spec.max} ${spec.unit}.`)
    if (!durationOk) return setError("Duration is a whole number of days between 1 and 365, or leave it empty for a daily goal.")
    setBusy(true)
    setError(null)
    try {
      await onSave(toInput(kind, amountNumber, durationNumber))
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't save that goal. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    if (!window.confirm("Remove your reading goal?")) return
    setBusy(true)
    setError(null)
    try {
      await onDelete()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't remove that goal. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <ModalPanel
        notchPosition="bottom-right"
        notchTight
        notch={
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : editing ? "Save goal" : "Add goal"}
          </Button>
        }
        className="flex flex-col gap-4 p-5 pb-24 sm:p-7 sm:pb-24"
      >
        {kinds.length > 1 ? (
          <div className="flex flex-col gap-2">
            <FieldLabel>Goal type</FieldLabel>
            <div role="radiogroup" aria-label="Goal type" className="mx-auto flex w-full max-w-[30rem] flex-wrap gap-2">
              {kinds.map((k) => (
                <button
                  key={k.key}
                  type="button"
                  role="radio"
                  aria-checked={kind === k.key}
                  onClick={() => {
                    setKind(k.key)
                    setError(null)
                  }}
                  className={cn(
                    "ds-focus min-h-11 flex-1 whitespace-nowrap rounded-full px-3 text-sm font-semibold transition-colors",
                    kind === k.key ? "bg-ds-gold text-ds-ink" : "bg-ds-white text-ds-ink hover:bg-ds-paper"
                  )}
                >
                  {k.label}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {custom ? (
          <div className="flex flex-col gap-2">
            <FieldLabel htmlFor="goal-title">Your goal</FieldLabel>
            <Input
              id="goal-title"
              maxLength={CUSTOM_GOAL_MAX}
              placeholder="e.g. Memorise Surah Al-Mulk"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <p className="ds-small text-center text-ds-muted-on-card">
              {hasReadingGoal
                ? "You already have a reading goal tracked by Quran.Foundation. This one is a personal reminder: it isn't tracked."
                : "Write anything you'd like to work toward. It's a personal reminder: it isn't tracked."}
            </p>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <FieldLabel htmlFor="goal-amount">{spec.unit === "minutes" ? "Minutes" : "Pages"}</FieldLabel>
                <Input id="goal-amount" type="number" inputMode="numeric" min={1} max={spec.max} value={amount} onChange={(e) => setAmount(e.target.value)} />
              </div>
              <div className="flex flex-col gap-2">
                <FieldLabel htmlFor="goal-duration">
                  Days <span className="font-normal not-italic">· optional</span>
                </FieldLabel>
                <Input id="goal-duration" type="number" inputMode="numeric" min={1} max={365} placeholder="Every day" value={duration} onChange={(e) => setDuration(e.target.value)} />
              </div>
            </div>

            {estimate.length > 0 ? (
              <div className="rounded-ds-inner bg-ds-text-on-card/10 p-4">
                <p className="ds-title text-ds-accent-text">Your first week</p>
                <ul className="mt-2 grid list-none grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3">
                  {estimate.map((d) => (
                    <li key={d.date} className="ds-small flex justify-between gap-3">
                      <span className="text-ds-muted-on-card">{dayLabel(d.date)}</span>
                      <span className="font-semibold">{amountLabel(d.amount)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </>
        )}

        {editing ? (
          <button type="button" onClick={() => void remove()} disabled={busy} className="ds-focus ds-small mx-auto min-h-11 rounded-full px-4 font-semibold text-ds-danger-on-card underline underline-offset-4">
            Remove this goal
          </button>
        ) : null}

        <FormError>{error}</FormError>
      </ModalPanel>
    </form>
  )
}

export function GoalModal({
  open,
  onClose,
  goal,
  hasReadingGoal,
  onSave,
  onAddCustom,
  onDelete,
  loadEstimate,
}: {
  open: boolean
  onClose: () => void
  /** the reading goal being edited; null when adding a new goal */
  goal: Goal | null
  hasReadingGoal: boolean
  onSave: (input: GoalInput) => Promise<void>
  onAddCustom: (title: string) => void
  onDelete: () => Promise<void>
  loadEstimate: (input: GoalInput) => Promise<EstimateDay[]>
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={goal ? "Edit your reading goal" : "Add a goal"}
      description={goal ? "A gentle daily target for your Quran reading, not a scoreboard." : "Set a daily reading target, or write a goal of your own."}
    >
      {/* mounted only while open, so every opening starts from the goal being edited */}
      {open ? (
        <GoalForm
          key={goal?.id ?? "new"}
          onClose={onClose}
          goal={goal}
          hasReadingGoal={hasReadingGoal}
          onSave={onSave}
          onAddCustom={onAddCustom}
          onDelete={onDelete}
          loadEstimate={loadEstimate}
        />
      ) : null}
    </Modal>
  )
}
