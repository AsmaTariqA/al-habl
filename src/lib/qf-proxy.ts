import { NextRequest, NextResponse } from "next/server"
import { getAccessToken } from "@/lib/qf-session"
import { getRequestUserId, sessionExpiredResponse, tryAgainResponse } from "@/lib/server-qf"

/**
 * Server only: passes a browser request on to Quran.Foundation with the signed-in person's token. Used by the
 * api/qf/* and api/qf-auth/* routes.
 */
export async function forwardToQf(request: NextRequest, url: string, extraHeaders: Record<string, string> = {}) {
  const userId = getRequestUserId(request)
  if (!userId) return sessionExpiredResponse()

  const token = await getAccessToken(userId)
  if (token.status === "signed-out") return sessionExpiredResponse()
  if (token.status === "unavailable") return tryAgainResponse()

  const body = request.method === "GET" || request.method === "HEAD" ? undefined : await request.text()
  const send = (accessToken: string) =>
    fetch(url, {
      method: request.method,
      headers: {
        "x-auth-token": accessToken,
        "x-client-id": process.env.NEXT_PUBLIC_QF_CLIENT_ID!,
        "Content-Type": "application/json",
        "Accept": "application/json",
        ...extraHeaders,
      },
      body,
    })

  let answer = await send(token.accessToken)

  // QF refused a token we thought was good: renew it and try once more. If it can't be renewed, the sign-in is over.
  if (answer.status === 401) {
    const renewed = await getAccessToken(userId, token.accessToken)
    if (renewed.status === "signed-out") return sessionExpiredResponse()
    if (renewed.status === "ok" && renewed.accessToken !== token.accessToken) {
      answer = await send(renewed.accessToken)
    }
  }

  return new NextResponse(await answer.text(), {
    status: answer.status,
    headers: { "Content-Type": "application/json" },
  })
}
