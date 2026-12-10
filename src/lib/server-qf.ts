import { NextRequest, NextResponse } from "next/server"
import { getAccessToken } from "@/lib/qf-session"
import { SESSION_EXPIRED_HEADER } from "@/lib/session-expired"

/** How long this browser stays signed in without a visit. Every visit starts the count again. */
const SIGN_IN_MAX_AGE = 60 * 60 * 24 * 60

export function setUserCookie(response: NextResponse, userId: string) {
  response.cookies.set({
    name: "qf_user_id",
    value: userId,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SIGN_IN_MAX_AGE,
  })
}

export function getRequestUserId(request: NextRequest) {
  return request.cookies.get("qf_user_id")?.value ?? null
}

export async function getRequestAccessToken(request: NextRequest) {
  const userId = getRequestUserId(request)
  if (!userId) {
    return null
  }

  const token = await getAccessToken(userId)
  if (token.status !== "ok") {
    return null
  }

  return {
    userId,
    accessToken: token.accessToken,
  }
}

/** The answer that tells the browser to ask for a new sign-in. */
export function sessionExpiredResponse() {
  return NextResponse.json({ error: "session_expired" }, { status: 401, headers: { [SESSION_EXPIRED_HEADER]: "1" } })
}

/** QF or the database could not be reached: not a reason to sign anyone out. */
export function tryAgainResponse() {
  return NextResponse.json({ error: "try_again" }, { status: 503 })
}

export function setRoomCookie(response: NextResponse, roomId: string) {
  response.cookies.set({
    name: "qf_room_id",
    value: roomId,
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  })
}
