import { NextRequest, NextResponse } from 'next/server'
import { getAccessToken } from '@/lib/qf-session'
import { getRequestUserId, sessionExpiredResponse, setUserCookie, tryAgainResponse } from '@/lib/server-qf'

/** The browser asks for its current access token. Only the sign-in cookie says who is asking. */
export async function POST(request: NextRequest) {
  const userId = getRequestUserId(request)
  if (!userId) return sessionExpiredResponse()

  const token = await getAccessToken(userId)
  if (token.status === 'signed-out') return sessionExpiredResponse()
  if (token.status === 'unavailable') return tryAgainResponse()

  const response = NextResponse.json({
    access_token: token.accessToken,
    expiresIn: Math.floor((token.expiresAt - Date.now()) / 1000),
  })
  // someone who keeps coming back stays signed in
  setUserCookie(response, userId)
  return response
}
