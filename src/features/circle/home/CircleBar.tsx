"use client"

import { Avatar, Button, Card, Chip, cn } from "@/components/ui"
import type { RoomMember } from "@/types/circle"

/**
 * The circle's own tile (the one gold highlight on the page): which circle this is, who has reflected today, and the
 * next step for you: write today's reflection (or see that you already did). Admins also get Manage circle here.
 */
const privacyLabel = { public: "Public", closed: "Closed", private: "Private" } as const

export function CircleBar({
  name,
  loading,
  privacy,
  members,
  reflectedIds,
  userId,
  dayNumber,
  onMembers,
  onManage,
  onReflect,
  canManage,
  className,
}: {
  name: string
  loading: boolean
  privacy?: keyof typeof privacyLabel
  members: RoomMember[]
  /** ids of the members who posted today */
  reflectedIds: Set<string>
  userId: string | null
  dayNumber: number
  onMembers: () => void
  onManage: () => void
  onReflect: () => void
  canManage: boolean
  className?: string
}) {
  const done = members.filter((m) => reflectedIds.has(m.user_id)).length
  const iDid = userId !== null && reflectedIds.has(userId)
  // the ones who reflected come first in the stack
  const stack = [...members].sort((a, b) => Number(reflectedIds.has(b.user_id)) - Number(reflectedIds.has(a.user_id))).slice(0, 6)
  const extra = Math.max(members.length - stack.length, 0)

  return (
    <Card tone="gold" className={cn("flex flex-col justify-between gap-5 p-5 sm:p-6", className)} role="region" aria-label="Your circle">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="ds-display-sm min-w-0 break-words sm:text-[1.75rem]">{loading ? "…" : name}</h1>
          {privacy ? <Chip tone="paper">{privacyLabel[privacy]}</Chip> : null}
        </div>
        <p className="ds-small">Day {dayNumber}</p>
      </div>

      <button
        type="button"
        onClick={onMembers}
        aria-label={`Members: ${members.length}. ${done} reflected today. Open the member list`}
        className="ds-focus -mx-2 flex w-fit max-w-full items-center gap-3 rounded-full px-2 py-1 text-left transition-colors hover:bg-ds-ink/10"
      >
        <span className="flex -space-x-2">
          {stack.map((m) => {
            const reflected = reflectedIds.has(m.user_id)
            // a filled paper avatar has reflected today; a gold one with a ring has not yet
            return <Avatar key={m.user_id} name={m.username} src={m.avatar} tone={reflected ? "paper" : "gold"} ringed={!reflected} />
          })}
        </span>
        <span className="ds-small font-semibold">
          {extra > 0 ? `+${extra} · ` : ""}
          {done} of {members.length} reflected today
        </span>
      </button>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ink" size="md" onClick={onReflect}>
          {iDid ? "Add another reflection" : "Write today's reflection"}
        </Button>
        {canManage ? (
          <Button variant="outline" size="md" onClick={onManage}>
            Manage circle
          </Button>
        ) : null}
      </div>
    </Card>
  )
}
