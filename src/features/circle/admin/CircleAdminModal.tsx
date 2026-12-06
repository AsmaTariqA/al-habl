"use client"

import { useCallback, useEffect, useState } from "react"
import { Avatar, Button, Chip, Input, Modal, Textarea, cn } from "@/components/ui"
import { InvitePanel } from "@/features/profile/InvitePanel"
import { FieldLabel, FormError, ModalPanel, PrivacyChoice, type Privacy } from "@/features/profile/parts"
import { getClientAccessToken } from "@/lib/client-access"
import { inviteByEmail, loadInviteLink } from "@/lib/circle-client"
import {
  approveJoinRequest,
  getJoinRequests,
  leaveRoom,
  rejectJoinRequest,
  removeRoomMember,
  setRoomAdmin,
  updateRoom,
  type RoomResult,
} from "@/lib/qf-api"
import type { Room, RoomMember } from "@/types/circle"

/**
 * Circle settings for admins and owners, built on the Quran.Foundation rooms API: edit the circle (name, description,
 * type), manage members and roles, answer join requests (Closed circles), invite people, and leave.
 * Everyone else gets the member list and "Leave circle". Quran.Foundation has no delete or transfer-ownership endpoint, so those are not offered.
 */
export type AdminTab = "details" | "members" | "requests" | "invite" | "leave"
type Tab = AdminTab

async function withToken<T>(run: (token: string) => Promise<T>): Promise<T> {
  const token = await getClientAccessToken()
  if (!token) throw new Error("Please sign in again.")
  return run(token)
}

function must(result: RoomResult) {
  if (!result.ok) throw new Error(result.message)
}

/* ── details ── */
function DetailsTab({ room, onChanged }: { room: Room; onChanged: () => void }) {
  const [name, setName] = useState(room.name)
  const [description, setDescription] = useState(room.description ?? "")
  const [privacy, setPrivacy] = useState<Privacy>(room.privacy ?? (room.is_public === false ? "private" : "public"))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  async function save() {
    if (!name.trim()) return setError("A circle needs a name.")
    setBusy(true)
    setError(null)
    setSaved(false)
    try {
      await withToken(async (t) => must(await updateRoom(t, room.id, { name, description, privacy })))
      setSaved(true)
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't save those changes.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
    >
      <div className="flex flex-col gap-2">
        <FieldLabel htmlFor="admin-name">Circle name</FieldLabel>
        <Input id="admin-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={50} className="mx-auto w-full max-w-[26rem]" />
      </div>
      <div className="flex flex-col gap-2">
        <FieldLabel htmlFor="admin-description">Description</FieldLabel>
        <Textarea id="admin-description" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder="What does your circle study?" className="mx-auto max-w-[30rem]" />
      </div>
      <div className="flex flex-col gap-2">
        <FieldLabel>Circle type</FieldLabel>
        <PrivacyChoice value={privacy} onChange={setPrivacy} />
      </div>
      <FormError>{error}</FormError>
      {saved ? (
        <p role="status" className="ds-small text-center font-semibold text-ds-accent-text">
          Saved.
        </p>
      ) : null}
      <div className="flex justify-center">
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  )
}

/* ── members ── */
function MemberRow({
  member,
  me,
  canManage,
  busy,
  onToggleAdmin,
  onRemove,
}: {
  member: RoomMember
  me: boolean
  canManage: boolean
  busy: boolean
  onToggleAdmin: () => void
  onRemove: () => void
}) {
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-ds-inner bg-ds-text-on-card/10 px-4 py-3">
      <Avatar name={member.username} src={member.avatar} tone="gold" />
      <div className="min-w-0 flex-1">
        <p className="ds-title break-words">
          {member.username}
          {me ? <span className="ds-caption font-normal text-ds-muted-on-card"> (you)</span> : null}
        </p>
        <div className="mt-1 flex gap-2">
          {member.is_owner ? <Chip>Owner</Chip> : member.is_admin ? <Chip tone="paper">Admin</Chip> : null}
        </div>
      </div>
      {canManage && !member.is_owner && !me ? (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={onToggleAdmin} disabled={busy}>
            {member.is_admin ? "Remove admin" : "Make admin"}
          </Button>
          <Button size="sm" variant="outline" onClick={onRemove} disabled={busy}>
            Remove
          </Button>
        </div>
      ) : null}
    </li>
  )
}

function MembersTab({ room, members, userId, canManage, onChanged }: { room: Room; members: RoomMember[]; userId: string | null; canManage: boolean; onChanged: () => void }) {
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function run(id: string, action: (token: string) => Promise<RoomResult>) {
    setBusyId(id)
    setError(null)
    try {
      await withToken(async (t) => must(await action(t)))
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work. Please try again.")
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <FormError>{error}</FormError>
      <ul className="flex max-h-[24rem] list-none flex-col gap-2 overflow-y-auto">
        {members.map((m) => (
          <MemberRow
            key={m.user_id}
            member={m}
            me={m.user_id === userId}
            canManage={canManage}
            busy={busyId === m.user_id}
            onToggleAdmin={() => void run(m.user_id, (t) => setRoomAdmin(t, room.id, m.user_id, !m.is_admin))}
            onRemove={() => {
              if (window.confirm(`Remove ${m.username} from ${room.name}?`)) void run(m.user_id, (t) => removeRoomMember(t, room.id, m.user_id))
            }}
          />
        ))}
      </ul>
    </div>
  )
}

/* ── join requests (Closed circles) ── */
function RequestsTab({ room, onChanged }: { room: Room; onChanged: () => void }) {
  const [requests, setRequests] = useState<RoomMember[] | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      setRequests(await withToken((t) => getJoinRequests(t, room.id)))
    } catch {
      setRequests([])
    }
  }, [room.id])

  useEffect(() => {
    let cancelled = false
    withToken((t) => getJoinRequests(t, room.id))
      .then((r) => !cancelled && setRequests(r))
      .catch(() => !cancelled && setRequests([]))
    return () => {
      cancelled = true
    }
  }, [room.id])

  async function answer(userId: string, approve: boolean) {
    setBusyId(userId)
    setError(null)
    try {
      await withToken(async (t) => must(approve ? await approveJoinRequest(t, room.id, userId) : await rejectJoinRequest(t, room.id, userId)))
      await load()
      if (approve) onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work. Please try again.")
    } finally {
      setBusyId(null)
    }
  }

  if (requests === null) return <p className="ds-body text-center text-ds-muted-on-card">Loading requests…</p>
  if (requests.length === 0) return <p className="ds-body py-6 text-center text-ds-muted-on-card">No one is waiting to join.</p>
  return (
    <div className="flex flex-col gap-3">
      <FormError>{error}</FormError>
      <ul className="flex max-h-[24rem] list-none flex-col gap-2 overflow-y-auto">
        {requests.map((r) => (
          <li key={r.user_id} className="flex flex-wrap items-center gap-3 rounded-ds-inner bg-ds-text-on-card/10 px-4 py-3">
            <Avatar name={r.username} src={r.avatar} tone="gold" />
            <p className="ds-title min-w-0 flex-1 break-words">{r.username}</p>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => void answer(r.user_id, true)} disabled={busyId === r.user_id}>
                Approve
              </Button>
              <Button size="sm" variant="outline" onClick={() => void answer(r.user_id, false)} disabled={busyId === r.user_id}>
                Decline
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ── leave ── */
function LeaveTab({ room, isOwner, onChanged, onLeft }: { room: Room; isOwner: boolean; onChanged: () => void; onLeft: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function leave() {
    if (!window.confirm(`Leave ${room.name}? You can join again from your profile if the circle allows it.`)) return
    setBusy(true)
    setError(null)
    try {
      const ok = await withToken((t) => leaveRoom(t, room.id))
      if (!ok) throw new Error("We couldn't leave the circle. Please try again.")
      onLeft()
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't leave the circle.")
      setBusy(false)
    }
  }

  async function makePrivate() {
    setBusy(true)
    setError(null)
    try {
      await withToken(async (t) => must(await updateRoom(t, room.id, { privacy: "private" })))
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't change the circle type.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-4 py-2 text-center">
      {isOwner ? (
        <>
          <p className="ds-body-lg">You own this circle.</p>
          <p className="ds-body mx-auto max-w-[32rem] text-ds-muted-on-card">
            Quran.Foundation does not offer apps a way to delete a circle or hand over its ownership, so neither is available here. To wind a
            circle down, make it Private so no one new can find it, then remove its members in the Members tab.
          </p>
          {room.privacy !== "private" ? (
            <div>
              <Button onClick={() => void makePrivate()} disabled={busy}>
                Make this circle Private
              </Button>
            </div>
          ) : null}
        </>
      ) : (
        <>
          <p className="ds-body-lg">Leave {room.name}?</p>
          <p className="ds-body mx-auto max-w-[32rem] text-ds-muted-on-card">Your reflections stay in the circle. You can join again from your profile if the circle allows it.</p>
          <div>
            <Button onClick={() => void leave()} disabled={busy} variant="outline">
              {busy ? "Leaving…" : "Leave circle"}
            </Button>
          </div>
        </>
      )}
      <FormError>{error}</FormError>
    </div>
  )
}

export function CircleAdminModal({
  open,
  onClose,
  room,
  members,
  userId,
  initialTab,
  onChanged,
  onLeft,
}: {
  open: boolean
  onClose: () => void
  room: Room
  members: RoomMember[]
  userId: string | null
  /** the tab to open on (admins default to Details, members to Members) */
  initialTab?: AdminTab
  /** refresh the circle after a change */
  onChanged: () => void
  onLeft: () => void
}) {
  const isOwner = room.is_owner === true || (userId !== null && room.created_by === userId)
  const isAdmin = isOwner || room.is_admin === true
  const [tab, setTab] = useState<Tab>(initialTab ?? (isAdmin ? "details" : "members"))

  const tabs: Array<{ key: Tab; label: string }> = isAdmin
    ? [
        { key: "details", label: "Details" },
        { key: "members", label: `Members · ${members.length}` },
        ...(room.privacy === "closed" ? [{ key: "requests" as const, label: "Requests" }] : []),
        { key: "invite", label: "Invite" },
        { key: "leave", label: "Leave" },
      ]
    : [
        { key: "members", label: `Members · ${members.length}` },
        { key: "leave", label: "Leave" },
      ]
  const active = tabs.some((t) => t.key === tab) ? tab : tabs[0].key

  const loadLink = useCallback(async () => withToken((t) => loadInviteLink(t, room)), [room])

  return (
    <Modal open={open} onClose={onClose} size="lg" title={isAdmin ? "Circle settings" : "Circle"} description={room.name}>
      <ModalPanel className="flex flex-col gap-5 p-4 sm:p-6">
        <div role="tablist" aria-label="Circle settings" className="flex flex-wrap justify-center gap-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active === t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "ds-focus inline-flex min-h-11 items-center rounded-full px-5 text-sm font-semibold transition-colors",
                active === t.key ? "bg-ds-gold text-ds-ink" : "bg-ds-text-on-card/10 text-ds-text-on-card hover:bg-ds-text-on-card/20"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* mounted only while open so each opening starts from the saved circle */}
        {open && active === "details" ? <DetailsTab key={room.id} room={room} onChanged={onChanged} /> : null}
        {open && active === "members" ? <MembersTab room={room} members={members} userId={userId} canManage={isAdmin} onChanged={onChanged} /> : null}
        {open && active === "requests" ? <RequestsTab room={room} onChanged={onChanged} /> : null}
        {open && active === "invite" ? <InvitePanel room={room} loadLink={loadLink} onInviteEmails={(emails) => withToken((t) => inviteByEmail(t, room.id, emails))} /> : null}
        {open && active === "leave" ? <LeaveTab room={room} isOwner={isOwner} onChanged={onChanged} onLeft={onLeft} /> : null}
      </ModalPanel>
    </Modal>
  )
}
