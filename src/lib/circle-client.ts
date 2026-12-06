"use client"

import {
  acceptInviteById,
  acceptInviteByToken,
  getRoomByUrl,
  inviteToRoomByEmail,
  requestToJoinRoom,
  type QfApiError,
} from "@/lib/qf-api"
import { session } from "@/lib/session"
import type { Room } from "@/types/circle"

/**
 * Browser-side circle actions used by the Profile hub (create, join, invite, enter). They call the app's own
 * routes (which hold the Quran.Foundation token and set the `qf_room_id` cookie) or the QF rooms API through the
 * authenticated proxy. Rooms API: https://api-docs.quran.foundation/docs/user_related_apis_versioned/1.0.0/rooms/
 *
 * How private circles work on Quran.Foundation: a Private group cannot be joined directly. Its admins hold a
 * `privateToken` (returned with the group profile); the link /invite/<url>/<token> carries it, and opening that
 * link calls GET /rooms/group/:url/accept/:token, which adds the person as a member.
 */

type ApiError = { error?: string }

async function readJson<T>(response: Response): Promise<T & ApiError> {
  try {
    return (await response.json()) as T & ApiError
  } catch {
    return {} as T & ApiError
  }
}

export async function createCircle(input: { name: string; description: string; privacy: "public" | "closed" | "private" }) {
  const response = await fetch("/api/circle", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: input.name.trim(), description: input.description.trim(), privacy: input.privacy }),
  })
  const data = await readJson<{ room?: Room | null; inviteCode?: string | null }>(response)
  if (!response.ok || !data.room?.id) throw new Error(data.error ?? "We couldn't create your circle. Please try again.")
  return { room: data.room, inviteCode: data.inviteCode ?? data.room.invite_code ?? null }
}

/** Joins a public circle (already being a member counts as success). */
export async function joinCircle(roomId: string) {
  const response = await fetch("/api/circle/join", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ roomId }),
  })
  const data = await readJson<{ success?: boolean }>(response)
  if (!response.ok) throw new Error(data.error ?? "We couldn't join that circle.")
}

/** Makes `roomId` the active circle and opens Circle Home. */
export function enterCircle(roomId: string) {
  session.setRoomId(roomId)
  window.location.href = "/circle"
}

/** Where the invite page lives, remembered across sign-in. */
export const PENDING_INVITE_KEY = "al-habl-pending-invite"

export function inviteLinkFor(origin: string, url: string, privateToken: string) {
  return `${origin}/invite/${encodeURIComponent(url)}/${encodeURIComponent(privateToken)}`
}

/**
 * The shareable invite link of a private circle you administer, or null when the circle has none
 * (public circles are found by search; only admins receive the token).
 */
export async function loadInviteLink(accessToken: string, room: Room): Promise<string | null> {
  const code = room.url ?? room.invite_code
  if (!code) return null
  const profile = await getRoomByUrl(accessToken, code)
  if (!profile?.private_token) return null
  return inviteLinkFor(window.location.origin, profile.url ?? code, profile.private_token)
}

/** QF e-mails each address an invite link (admins only). */
export async function inviteByEmail(accessToken: string, roomId: string, emails: string[]) {
  const result = await inviteToRoomByEmail(accessToken, roomId, emails)
  if (!result.invited) {
    throw new Error(
      result.error?.status === 403
        ? "Only the circle's admins can send invitations."
        : "We couldn't send those invitations. Check the addresses and try again."
    )
  }
}

function inviteFailure(error: QfApiError | null): Error {
  if (error?.status === 401 || error?.status === 403) return new Error("Please sign in again to use this invite.")
  return new Error("This invite link isn't valid any more. Ask for a new one.")
}

/** Opens a private circle's shareable link: adds you as a member and returns the circle's id. */
export async function acceptPrivateInvite(accessToken: string, url: string, inviteToken: string) {
  const { accepted, error } = await acceptInviteByToken(accessToken, url, inviteToken)
  if (!accepted) throw inviteFailure(error)
  return accepted.roomId
}

export type ParsedInvite =
  | { kind: "link"; url: string; token: string }
  | { kind: "direct"; roomId: string; token: string }
  | { kind: "code"; code: string }

/**
 * What a pasted invite can be: an Al-Habl invite link (/invite/<url>/<token>), a Quran.Foundation accept link
 * (.../rooms/group/<url>/accept/<token>), the e-mailed direct link (.../rooms/<id>/accept-invite?token=), or
 * a plain circle code (its URL).
 */
export function parseInvite(input: string): ParsedInvite {
  const text = input.trim()
  const own = text.match(/\/invite\/([^/?#\s]+)\/([^/?#\s]+)/)
  if (own) return { kind: "link", url: decodeURIComponent(own[1]), token: decodeURIComponent(own[2]) }
  const accept = text.match(/group\/([^/?#\s]+)\/accept\/([^/?#\s]+)/)
  if (accept) return { kind: "link", url: decodeURIComponent(accept[1]), token: decodeURIComponent(accept[2]) }
  const direct = text.match(/rooms\/(\d+)\/accept-invite/)
  const token = text.match(/[?&]token=([^&#\s]+)/)
  if (direct && token) return { kind: "direct", roomId: direct[1], token: decodeURIComponent(token[1]) }
  const segments = text.replace(/[?#].*$/, "").split("/").filter(Boolean)
  return { kind: "code", code: (segments[segments.length - 1] ?? text).toLowerCase() }
}

export type InviteOutcome = { roomId: string; message?: string }

/** Uses a pasted invite (link or code) and says where to go: into the circle, or a note about what happens next. */
export async function joinByInvite(accessToken: string, input: string): Promise<InviteOutcome> {
  const invite = parseInvite(input)

  if (invite.kind === "link") {
    return { roomId: await acceptPrivateInvite(accessToken, invite.url, invite.token) }
  }
  if (invite.kind === "direct") {
    const { accepted, error } = await acceptInviteById(accessToken, invite.roomId, invite.token)
    if (!accepted) throw inviteFailure(error)
    return { roomId: invite.roomId }
  }

  if (!invite.code) throw new Error("Paste an invite link or code first.")
  const room = await getRoomByUrl(accessToken, invite.code)
  if (!room?.id) throw new Error("We couldn't find a circle for that code. Check it and try again.")
  if (room.is_member) return { roomId: room.id }
  if (room.privacy === "private") {
    throw new Error("This circle is private. Ask its admin for an invite link, then paste the link here.")
  }
  if (room.privacy === "closed") {
    const result = await requestToJoinRoom(accessToken, room.id)
    if (!result.requested) throw new Error("We couldn't send your request. Please try again.")
    return { roomId: room.id, message: `Request sent to ${room.name}. An admin will review it.` }
  }
  await joinCircle(room.id)
  return { roomId: room.id }
}

/** A "Join" on a search result: public circles join at once, closed ones send a request. */
export async function joinFromSearch(accessToken: string, room: Room): Promise<InviteOutcome> {
  if (room.privacy === "closed") {
    const result = await requestToJoinRoom(accessToken, room.id)
    if (!result.requested) throw new Error("We couldn't send your request. Please try again.")
    return { roomId: room.id, message: `Request sent to ${room.name}. An admin will review it.` }
  }
  await joinCircle(room.id)
  return { roomId: room.id }
}
