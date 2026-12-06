"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { Avatar, Button, Card, Chip } from "@/components/ui"
import { CircleAdminModal } from "@/features/circle/admin/CircleAdminModal"
import { useCircle } from "@/hooks/useCircle"
import { loadInviteLink } from "@/lib/circle-client"
import { getClientAccessToken } from "@/lib/client-access"
import { session } from "@/lib/session"
import type { RoomMember } from "@/types/circle"
import { CircleSidebar, CircleTopBar } from "./home/CircleHeader"

function MemberSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2" aria-busy="true" aria-label="Loading members">
      {[0, 1, 2, 3].map((item) => (
        <div key={item} className="flex items-center gap-3 rounded-ds-inner bg-ds-card-nested p-4">
          <span className="h-10 w-10 animate-pulse rounded-full bg-ds-text-on-card/15" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="h-4 w-2/5 animate-pulse rounded-full bg-ds-text-on-card/15" />
            <span className="h-3 w-1/3 animate-pulse rounded-full bg-ds-text-on-card/15" />
          </span>
        </div>
      ))}
    </div>
  )
}

export function MembersView() {
  const router = useRouter()
  const [roomId, setRoomId] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [restoreError, setRestoreError] = useState<string | null>(null)
  const [manageMembersOpen, setManageMembersOpen] = useState(false)
  const { room, members, posts, userId, loading, fetchRoom } = useCircle(roomId)

  useEffect(() => {
    if (roomId) return

    const existing = session.getRoomId()
    if (existing) {
      const timer = window.setTimeout(() => setRoomId(existing), 0)
      return () => window.clearTimeout(timer)
    }

    let cancelled = false
    async function restoreRoom() {
      try {
        const response = await fetch("/api/circle")
        if (!response.ok) throw new Error("We couldn't load your circle.")
        const data = (await response.json()) as { room?: { id?: string } | null }
        if (cancelled) return
        if (data.room?.id) {
          session.setRoomId(data.room.id)
          setRoomId(data.room.id)
        } else {
          setRestoreError("You haven't joined a circle yet.")
        }
      } catch {
        if (!cancelled) setRestoreError("We couldn't load your circle. Please try again.")
      }
    }

    void restoreRoom()
    return () => {
      cancelled = true
    }
  }, [roomId])

  const uniqueMembers = useMemo(() => {
    const unique = new Map<string, RoomMember>()
    for (const member of members) {
      if (!unique.has(member.user_id)) unique.set(member.user_id, member)
    }
    return Array.from(unique.values())
  }, [members])

  const reflectedIds = new Set(
    uniqueMembers.filter((member) => member.has_reflected_today).map((member) => member.user_id)
  )
  const today = new Date().toDateString()
  for (const post of posts) {
    const createdAt = new Date(post.created_at)
    if (!Number.isNaN(createdAt.getTime()) && createdAt.toDateString() === today) reflectedIds.add(post.user_id)
  }
  const reflectedToday = uniqueMembers.filter((member) => reflectedIds.has(member.user_id)).length
  const canManageMembers = Boolean(
    room &&
      (room.is_owner ||
        room.is_admin ||
        (userId && room.created_by === userId) ||
        members.some((member) => member.user_id === userId && (member.is_admin || member.is_owner)))
  )
  const reflectingMembers = [...uniqueMembers]
    .sort((a, b) => Number(reflectedIds.has(b.user_id)) - Number(reflectedIds.has(a.user_id)))
    .slice(0, 6)

  // Private circles share a link (admins only receive its token); public and closed circles are found by their code.
  const isPrivate = room?.privacy === "private" || room?.is_public === false
  const code = room?.url ?? room?.invite_code ?? ""
  const [inviteLink, setInviteLink] = useState<string | null | undefined>(undefined) // undefined = loading
  useEffect(() => {
    if (!room || !isPrivate || !canManageMembers) return
    let cancelled = false
    getClientAccessToken()
      .then((token) => (token ? loadInviteLink(token, room) : null))
      .then((link) => !cancelled && setInviteLink(link))
      .catch(() => !cancelled && setInviteLink(null))
    return () => {
      cancelled = true
    }
  }, [room, isPrivate, canManageMembers])

  // public and closed circles share /invite/<circle>; private ones share the admin-only link with its token
  const publicLink = !isPrivate && code && typeof window !== "undefined" ? `${window.location.origin}/invite/${encodeURIComponent(code)}` : ""
  const shareValue = isPrivate ? (inviteLink ?? "") : publicLink
  const shareWhat = "invite link"

  async function copyInvite() {
    if (!shareValue) return
    try {
      await navigator.clipboard.writeText(shareValue)
      setCopied(true)
      setFeedback(`Copied the ${shareWhat}.`)
      window.setTimeout(() => setCopied(false), 1600)
      window.setTimeout(() => setFeedback(null), 2500)
    } catch {
      setFeedback(`Couldn't copy the ${shareWhat}. Please copy it manually.`)
    }
  }

  async function shareInvite() {
    if (!shareValue) return
    if (navigator.share) {
      try {
        await navigator.share({ title: "Join my Al-Habl circle", url: shareValue })
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return
        setFeedback(`Couldn't share the ${shareWhat}. You can copy it instead.`)
      }
      return
    }
    await copyInvite()
  }

  return (
    <div className="flex min-h-dvh bg-ds-page text-ds-text">
      <CircleSidebar current="/circle/members" />
      <main className="mx-auto flex w-full min-w-0 max-w-[1480px] flex-1 flex-col gap-4 px-3 pb-[calc(var(--tabbar-h)+1.5rem)] pt-3 sm:px-6 lg:pt-6 xl:px-10">
        <CircleTopBar />

        <header className="flex flex-wrap items-end justify-between gap-3 border-b border-ds-border-page pb-4">
          <div className="min-w-0">
            <p className="ds-eyebrow uppercase text-ds-accent-page">Your circle</p>
            <h1 className="ds-display-sm mt-1 break-words">{room?.name ?? (loading ? "Loading circle…" : "Members")}</h1>
            <p className="ds-small mt-1 text-ds-text-muted">Get to know your companions and see today&apos;s shared rhythm.</p>
          </div>
          {room?.privacy ? <Chip tone="paper">{room.privacy}</Chip> : null}
        </header>

        {restoreError ? (
          <Card className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6" role="status">
            <p className="ds-body">{restoreError}</p>
            <Button href="/profile" size="sm">Go to your profile</Button>
          </Card>
        ) : (
          <>
            <Card tone="gold" className="flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6" role="region" aria-label="Today's reflection progress">
              <div>
                <p className="ds-eyebrow uppercase">Today&apos;s reflections</p>
                <p className="ds-title mt-1">
                  {loading ? "Loading progress…" : `${reflectedToday} of ${uniqueMembers.length} members reflected`}
                </p>
              </div>
              <div className="flex -space-x-2" aria-label={`${reflectedToday} members have reflected today`}>
                {reflectingMembers.map((member) => {
                  const reflected = reflectedIds.has(member.user_id)
                  return (
                    <Avatar
                      key={member.user_id}
                      name={member.username}
                      src={member.avatar}
                      tone={reflected ? "paper" : "gold"}
                      ringed={!reflected}
                    />
                  )
                })}
              </div>
            </Card>

            <Card className="flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="invite-title">
              <div>
                <h2 id="invite-title" className="ds-title">Invite companions</h2>
                <p className="ds-small mt-1 text-ds-muted-on-card">
                  {isPrivate
                    ? "Anyone with this link can join your private circle. Share it only with people you want in."
                    : "Share this link so others can join your circle. People can also find it by searching its name."}
                </p>
              </div>
              {isPrivate && !canManageMembers ? (
                <p className="ds-small rounded-ds-inner bg-ds-card-nested p-4 text-ds-muted-on-card">
                  Only the circle&apos;s admins can see its invite link.
                </p>
              ) : isPrivate && inviteLink === undefined ? (
                <p className="ds-small rounded-ds-inner bg-ds-card-nested p-4 text-ds-muted-on-card">Getting your invite link…</p>
              ) : isPrivate && !inviteLink ? (
                <p className="ds-small rounded-ds-inner bg-ds-card-nested p-4 text-ds-muted-on-card">
                  The invite link isn&apos;t available right now. Try again in a moment.
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-3 rounded-ds-inner bg-ds-card-nested p-4 sm:p-5">
                  <p className="ds-small min-w-0 flex-1 select-all break-all text-ds-accent-text">{shareValue || "…"}</p>
                  <div className="flex shrink-0 gap-2">
                    <Button size="sm" variant="outline" onClick={() => void copyInvite()} disabled={!shareValue}>
                      {copied ? "Copied" : "Copy link"}
                    </Button>
                    <Button size="sm" onClick={() => void shareInvite()} disabled={!shareValue}>
                      Share
                    </Button>
                  </div>
                </div>
              )}
              {feedback ? <p role="status" className="ds-caption text-ds-muted-on-card">{feedback}</p> : null}
            </Card>

            <Card className="flex flex-col gap-4 p-5 sm:p-6" aria-labelledby="members-title">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 id="members-title" className="ds-title">Circle members</h2>
                  <p className="ds-small mt-1 text-ds-muted-on-card">Your circle, growing through daily reflection.</p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Chip>{uniqueMembers.length} {uniqueMembers.length === 1 ? "member" : "members"}</Chip>
                  {canManageMembers ? (
                    <Button size="sm" variant="outline" onClick={() => setManageMembersOpen(true)}>
                      Manage members
                    </Button>
                  ) : null}
                </div>
              </div>

              {loading ? (
                <MemberSkeleton />
              ) : uniqueMembers.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-ds-inner bg-ds-card-nested px-5 py-10 text-center">
                  <Avatar name={room?.name ?? "Circle"} size="lg" tone="gold" />
                  <p className="ds-title mt-2">Your circle is ready to grow</p>
                  <p className="ds-small max-w-md text-ds-muted-on-card">Share the invite above to welcome your first companions.</p>
                </div>
              ) : (
                <ul className="grid list-none gap-3 sm:grid-cols-2">
                  {uniqueMembers.map((member) => {
                    const reflected = reflectedIds.has(member.user_id)
                    const isOwner = member.is_owner || member.user_id === room?.created_by
                    const isAdmin = member.is_admin || isOwner
                    return (
                      <li
                        key={member.user_id}
                        className="flex min-w-0 items-center gap-3 rounded-ds-inner bg-ds-card-nested p-4"
                      >
                        <Avatar
                          name={member.username}
                          src={member.avatar}
                          tone={reflected ? "paper" : "gold"}
                          ringed={!reflected}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="ds-small truncate font-semibold">{member.username}</p>
                            {isAdmin ? <Chip tone="paper">{isOwner ? "Owner" : "Admin"}</Chip> : null}
                          </div>
                        </div>
                        <Chip tone={reflected ? "gold" : "paper"}>{reflected ? "Reflected" : "Yet to reflect"}</Chip>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          </>
        )}
      </main>
      {room && manageMembersOpen && canManageMembers ? (
        <CircleAdminModal
          open
          onClose={() => setManageMembersOpen(false)}
          room={room}
          members={uniqueMembers}
          userId={userId}
          initialTab="members"
          onChanged={() => void fetchRoom()}
          onLeft={() => {
            session.clearRoomId()
            router.replace("/profile")
          }}
        />
      ) : null}
    </div>
  )
}
