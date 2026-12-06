"use client"

import { useEffect, useState } from "react"
import { AuthShell } from "@/components/auth/AuthShell"
import { Button, Card, LogInIcon } from "@/components/ui"
import { acceptPrivateInvite, enterCircle, joinFromSearch, PENDING_INVITE_KEY } from "@/lib/circle-client"
import { getClientAccessToken } from "@/lib/client-access"
import { getRoomByUrl } from "@/lib/qf-api"
import type { Room } from "@/types/circle"

/**
 * The page behind a circle's invite link: /invite/<circle>/<token> for a private circle, /invite/<circle> for a public or
 * closed one (public joins at once, closed sends a request to the admins). Signed out: sign in first (the link
 * is remembered and reopened after Quran.Foundation sign-in). Signed in: show which circle it is and let the
 * person accept, which calls GET /rooms/group/:url/accept/:token and opens the circle.
 */
type Phase = "checking" | "signed-out" | "ready" | "joining" | "error" | "requested"

export function InviteView({ url, token }: { url: string; token?: string }) {
  const [phase, setPhase] = useState<Phase>("checking")
  const [room, setRoom] = useState<Room | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      const access = await getClientAccessToken().catch(() => null)
      if (cancelled) return
      if (!access) return setPhase("signed-out")
      setPhase("ready")
      // a private circle may not show its profile to someone who has not joined yet: the invite still works
      const found = await getRoomByUrl(access, url).catch(() => null)
      if (!cancelled) setRoom(found)
    })()
    return () => {
      cancelled = true
    }
  }, [url])

  function signIn() {
    try {
      localStorage.setItem(PENDING_INVITE_KEY, window.location.pathname)
    } catch {
      /* private mode: the person can open the link again after signing in */
    }
    window.location.href = "/auth/login"
  }

  async function accept() {
    setPhase("joining")
    setMessage(null)
    try {
      const access = await getClientAccessToken()
      if (!access) return setPhase("signed-out")
      if (token) {
        enterCircle(await acceptPrivateInvite(access, url, token))
        return
      }
      const target = room ?? (await getRoomByUrl(access, url).catch(() => null))
      if (!target?.id) throw new Error("We couldn't find this circle. Check the link and try again.")
      if (target.is_member) return enterCircle(target.id)
      if (target.privacy === "private") throw new Error("This circle is private. Ask its admin for an invite link.")
      const outcome = await joinFromSearch(access, target)
      if (outcome.message) {
        setMessage(outcome.message)
        setPhase("requested")
        return
      }
      enterCircle(outcome.roomId)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "We couldn't use this invite.")
      setPhase("error")
    }
  }

  const name = room?.name

  return (
    <AuthShell>
      <Card
        className="ds-swap flex flex-col gap-4 px-4 pb-4 pt-[4.5rem] sm:px-6 sm:pb-6 lg:pt-[5rem]"
        notchPosition="top-left"
        notch={<p className="ds-display-md px-2 pb-1 text-ds-text">You&apos;re invited</p>}
      >
        <Card tone="nested" radius="md" className="flex flex-col items-center gap-3 px-6 py-8 text-center sm:py-10" role="status" aria-live="polite">
          <h1 className="ds-display-lg">{name ?? (token ? "A private study circle" : "A study circle")}</h1>
          {room ? <p className="ds-body text-ds-muted-on-card">{room.member_count} {room.member_count === 1 ? "member" : "members"}</p> : null}
          <p className="ds-body-lg max-w-[28rem] text-ds-muted-on-card">
            {phase === "signed-out"
              ? "Sign in with Quran.Foundation to join. We'll bring you straight back to this invite."
              : "Someone invited you to study one ayah a day together. Accepting adds you as a member."}
          </p>
        </Card>

        {phase === "error" && message ? (
          <p role="alert" className="ds-small rounded-ds-inner border border-ds-danger-on-card/40 bg-ds-danger-on-card/10 px-4 py-3 text-ds-danger-on-card">
            {message}
          </p>
        ) : null}

        {phase === "requested" && message ? (
          <p role="status" className="ds-small rounded-ds-inner bg-ds-card-nested px-4 py-3 text-ds-text-on-card">
            {message}
          </p>
        ) : null}

        {phase === "requested" ? (
          <Button size="lg" href="/profile" className="w-full">
            Back to your profile
          </Button>
        ) : phase === "signed-out" ? (
          <Button size="lg" icon={<LogInIcon size={26} />} iconPosition="end" onClick={signIn} className="w-full justify-between pl-8">
            Sign in to join
          </Button>
        ) : (
          <Button size="lg" onClick={() => void accept()} disabled={phase === "checking" || phase === "joining"} className="w-full">
            {phase === "joining" ? "Joining…" : phase === "error" ? "Try again" : name ? `Join ${name}` : "Join this circle"}
          </Button>
        )}
      </Card>
    </AuthShell>
  )
}
