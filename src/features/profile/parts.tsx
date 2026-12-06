"use client"

import type { ReactNode } from "react"
import { Button, Card, Chip, cn } from "@/components/ui"
import type { CardProps } from "@/components/ui/Card"
import type { Room } from "@/types/circle"

/**
 * Small building blocks shared by the Profile screen and its dialogs.
 */

/** The form surface inside a dialog: an ink card on the paper dialog, a charcoal card on the dark one. */
export function ModalPanel({ className, ...rest }: CardProps) {
  return (
    <Card
      radius="lg"
      notchTone="modal"
      className={cn("[.theme-dark_&]:[--card-bg:var(--ds-card-nested)]", className)}
      {...rest}
    />
  )
}

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("block animate-pulse rounded-full bg-ds-text-on-card/15", className)} />
}

/** "8 members" / "1 member" */
export function memberLabel(count: number) {
  return `${count} ${count === 1 ? "member" : "members"}`
}

/** Counts from the Quran.Foundation lists are capped by the page size we request; show "20+" when full. */
export function countLabel(count: number, pageSize = 20) {
  return count >= pageSize ? `${pageSize}+` : String(count)
}

/**
 * One circle in a list: name, visibility, members, and a single action sitting in the notch.
 * `tile` is the colour of the tile the row sits on (pre-hydration notch fill).
 */
export function CircleRow({
  room,
  action,
  actionLabel,
  onAction,
  busy = false,
  active = false,
  tile = "inverse",
  onInvite,
}: {
  room: Room
  action: "Enter" | "Join" | "Request"
  actionLabel?: string
  onAction: () => void
  /** shown for circles you administer */
  onInvite?: () => void
  busy?: boolean
  active?: boolean
  tile?: "inverse" | "nested"
}) {
  return (
    <Card
      radius="md"
      notchPosition="bottom-right"
      notchTone={tile}
      notchTight
      notch={
        <Button size="sm" onClick={onAction} disabled={busy} aria-label={`${actionLabel ?? action} ${room.name}`}>
          {busy ? "…" : action}
        </Button>
      }
      className="flex min-h-[6.75rem] flex-col gap-2 p-4"
    >
      <p className="ds-title break-words pr-2">{room.name}</p>
      <div className="flex flex-wrap items-center gap-2">
        {room.is_public !== undefined ? <Chip>{room.is_public ? "Public" : "Private"}</Chip> : null}
        {active ? <Chip tone="paper">Active</Chip> : null}
        {onInvite ? (
          <button
            type="button"
            onClick={onInvite}
            aria-label={`Invite people to ${room.name}`}
            // sits next to the chips, not at the right edge: out there it runs into the notch that holds the Enter button
            className="ds-focus ds-small -my-2 min-h-11 rounded-full px-2 font-semibold underline underline-offset-4"
          >
            Invite people
          </button>
        ) : null}
      </div>
      <p className="ds-caption mt-auto pr-24 text-ds-muted-on-card">{memberLabel(room.member_count)}</p>
    </Card>
  )
}

/** Label above a block inside a dialog panel ("Circle name"). */
export function FieldLabel({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="ds-title block text-center italic">
      {children}
    </label>
  )
}

/** Error line inside a dialog (light red: panels are ink in both themes). */
export function FormError({ children }: { children: ReactNode }) {
  if (!children) return null
  return (
    <p
      role="alert"
      className="ds-small rounded-ds-inner border border-ds-danger-on-card/40 bg-ds-danger-on-card/10 px-4 py-3 text-ds-danger-on-card"
    >
      {children}
    </p>
  )
}

/** The three circle types Quran.Foundation supports. */
export type Privacy = "public" | "closed" | "private"
export const PRIVACY_OPTIONS: Array<{ key: Privacy; label: string; note: string }> = [
  { key: "public", label: "Public", note: "Anyone can find it in search and join." },
  { key: "closed", label: "Closed", note: "Anyone can find it and ask to join. An admin approves." },
  { key: "private", label: "Private", note: "Hidden from search. People join with your invite link." },
]

/** Pick public, closed or private, with a one-line explanation of the choice. */
export function PrivacyChoice({ value, onChange, label = "Circle type" }: { value: Privacy; onChange: (value: Privacy) => void; label?: string }) {
  const note = PRIVACY_OPTIONS.find((o) => o.key === value)?.note
  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label={label} className="mx-auto flex w-full max-w-[26rem] gap-2">
        {PRIVACY_OPTIONS.map((o) => (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={value === o.key}
            onClick={() => onChange(o.key)}
            className={cn(
              "ds-focus min-h-11 flex-1 rounded-full text-sm font-semibold transition-colors",
              value === o.key ? "bg-ds-gold text-ds-ink" : "bg-ds-white text-ds-ink hover:bg-ds-paper"
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
      <p className="ds-small text-center text-ds-muted-on-card">{note}</p>
    </div>
  )
}
