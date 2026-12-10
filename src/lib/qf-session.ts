import { OAuthTokenError, refreshTokens } from "@/lib/auth"
import { getSupabaseAdmin } from "@/lib/supabase"

/**
 * Server only. The one place a signed-in person's Quran.Foundation tokens are read and renewed.
 *
 * QF hands out a new refresh token each time one is used, and treats a second use of the old one as theft: it cancels
 * the whole sign-in. A screen sends several requests at once, so if each of them renewed the token on its own, the first
 * visit after the access token ran out would sign the person out. So only one renewal may run per person:
 *  - inside one server instance, callers share the same promise (`pending`);
 *  - across instances, the renewer first writes a claim on the session row, and the others wait for its result.
 * Never call QF's refresh grant from anywhere else.
 */
export type AccessTokenResult =
  | { status: "ok"; accessToken: string; expiresAt: number }
  /** no session, or QF no longer accepts it: only signing in again helps */
  | { status: "signed-out" }
  /** the database or QF could not be reached: the session may well be fine, try again later */
  | { status: "unavailable" }

const TABLE = "user_sessions"
/** renew once the access token has less than this left */
const RENEW_BEFORE_MS = 5 * 60_000
/** below this the current token is no longer worth handing out while a renewal is under way or has failed */
const STILL_USABLE_MS = 30_000
/** a claim older than this was abandoned (its server stopped), so another may take over. Longer than QF's timeouts. */
const CLAIM_LASTS_MS = 25_000
const WAIT_MS = 300
/** how the claim is written: in place of the refresh token, which it keeps */
const CLAIM = /^renewing:(\d+):([\s\S]+)$/

const pending = new Map<string, Promise<AccessTokenResult>>()

/**
 * A usable access token for this person, renewed first if it is about to run out. Pass `rejected` when QF has just
 * refused that token, to renew it even though its time is not up.
 */
export function getAccessToken(userId: string, rejected?: string): Promise<AccessTokenResult> {
  const key = `${userId}\n${rejected ?? ""}`
  let running = pending.get(key)
  if (!running) {
    running = resolveToken(userId, rejected)
      .catch((error): AccessTokenResult => {
        console.error("Could not read the session:", error instanceof Error ? error.message : error)
        return { status: "unavailable" }
      })
      .finally(() => pending.delete(key))
    pending.set(key, running)
  }
  return running
}

async function resolveToken(userId: string, rejected?: string): Promise<AccessTokenResult> {
  const db = getSupabaseAdmin()
  const giveUpAt = Date.now() + CLAIM_LASTS_MS

  while (Date.now() < giveUpAt) {
    const { data: row, error } = await db
      .from(TABLE)
      .select("access_token, refresh_token, expires_at")
      .eq("qf_user_id", userId)
      .maybeSingle()
    if (error) throw error
    if (!row) return { status: "signed-out" }

    const expiresAt = Date.parse(row.expires_at)
    const current: AccessTokenResult = { status: "ok", accessToken: row.access_token, expiresAt }
    const left = row.access_token === rejected ? 0 : expiresAt - Date.now()
    if (left > RENEW_BEFORE_MS) return current

    const claim = CLAIM.exec(row.refresh_token ?? "")
    if (claim && Date.now() - Number(claim[1]) < CLAIM_LASTS_MS) {
      // someone else is renewing right now: use the old token while it lasts, otherwise wait for the new one
      if (left > STILL_USABLE_MS) return current
      await new Promise((resolve) => setTimeout(resolve, WAIT_MS))
      continue
    }
    const refreshToken: string = claim ? claim[2] : (row.refresh_token ?? "")
    if (!refreshToken) return left > STILL_USABLE_MS ? current : { status: "signed-out" }

    // Claim the renewal. Moving expires_at by a millisecond means only the first writer still finds the row it read.
    const claimedExpiry = new Date(expiresAt - 1).toISOString()
    const claimed = await db
      .from(TABLE)
      .update({ refresh_token: `renewing:${Date.now()}:${refreshToken}`, expires_at: claimedExpiry })
      .eq("qf_user_id", userId)
      .eq("expires_at", row.expires_at)
      .select("qf_user_id")
    if (claimed.error) throw claimed.error
    if (!claimed.data?.length) continue // someone else claimed it first: read again

    const renewed = await renew(userId, refreshToken, claimedExpiry)
    // QF being unreachable does not end a session whose current token still works
    return renewed.status === "unavailable" && left > STILL_USABLE_MS ? current : renewed
  }
  return { status: "unavailable" }
}

async function renew(userId: string, refreshToken: string, claimedExpiry: string): Promise<AccessTokenResult> {
  const db = getSupabaseAdmin()
  let tokens
  try {
    tokens = await refreshTokens(refreshToken)
  } catch (error) {
    const refused = isRefusal(error)
    console.error("Could not renew the Quran.Foundation token:", error instanceof Error ? error.message : error)
    // Refused: forget the dead token, so later requests say "signed out" without asking QF again. Anything else:
    // hand the token back for a later try. Neither touches a row that a new sign-in has replaced in the meantime.
    await db
      .from(TABLE)
      .update(refused ? { refresh_token: "", expires_at: new Date(0).toISOString() } : { refresh_token: refreshToken })
      .eq("qf_user_id", userId)
      .eq("expires_at", claimedExpiry)
    return { status: refused ? "signed-out" : "unavailable" }
  }

  const expiresAt = Date.now() + tokens.expires_in * 1000
  const next = {
    access_token: tokens.access_token,
    refresh_token: tokens.refresh_token || refreshToken,
    expires_at: new Date(expiresAt).toISOString(),
  }
  let { error } = await db.from(TABLE).update(next).eq("qf_user_id", userId)
  // the old refresh token is now used up, so losing the new one would sign the person out: try once more
  if (error) ({ error } = await db.from(TABLE).update(next).eq("qf_user_id", userId))
  if (error) console.error("Renewed the token but could not save it:", error.message)

  return { status: "ok", accessToken: tokens.access_token, expiresAt }
}

/** QF answered "no" to this refresh token (as opposed to a network failure, an outage or a wrong client secret). */
function isRefusal(error: unknown) {
  return (
    error instanceof OAuthTokenError &&
    (error.status === 400 || error.status === 401) &&
    !error.body.includes("invalid_client")
  )
}
