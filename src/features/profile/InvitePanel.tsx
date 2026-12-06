"use client"

import { useEffect, useRef, useState } from "react"
import { Button, Input, Textarea } from "@/components/ui"
import type { Room } from "@/types/circle"
import { FormError } from "./parts"

/**
 * Everything needed to bring people into a circle: the shareable invite link (private circles; admins only),
 * the circle code, and e-mail invitations (Quran.Foundation sends each person a link).
 */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function InvitePanel({
  room,
  loadLink,
  onInviteEmails,
}: {
  room: Room
  loadLink: () => Promise<string | null>
  onInviteEmails: (emails: string[]) => Promise<void>
}) {
  const [link, setLink] = useState<string | null | undefined>(undefined) // undefined = loading
  const [copied, setCopied] = useState<"link" | "code" | null>(null)
  const [emails, setEmails] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<string | null>(null)
  const code = room.url ?? room.invite_code ?? ""

  // the link is fetched once per mount; the loader may be a new function on every parent render
  const loader = useRef(loadLink)
  useEffect(() => {
    loader.current = loadLink
  })
  useEffect(() => {
    let cancelled = false
    loader
      .current()
      .then((l) => !cancelled && setLink(l))
      .catch(() => !cancelled && setLink(null))
    return () => {
      cancelled = true
    }
  }, [])

  async function copy(text: string, what: "link" | "code") {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
      window.setTimeout(() => setCopied(null), 2000)
    } catch {
      /* clipboard blocked: the text is visible to copy by hand */
    }
  }

  async function share() {
    if (!link) return
    try {
      await navigator.share({ title: `Join ${room.name} on Al-Habl`, text: `Join my study circle "${room.name}" on Al-Habl.`, url: link })
    } catch {
      /* cancelled */
    }
  }

  async function sendEmails() {
    const list = [...new Set(emails.split(/[\s,;]+/).map((e) => e.trim().toLowerCase()).filter(Boolean))]
    if (list.length === 0) return setError("Add at least one e-mail address.")
    const bad = list.find((e) => !EMAIL.test(e))
    if (bad) return setError(`“${bad}” doesn't look like an e-mail address.`)
    setBusy(true)
    setError(null)
    setSent(null)
    try {
      await onInviteEmails(list)
      setSent(`Invitation${list.length === 1 ? "" : "s"} sent to ${list.length} ${list.length === 1 ? "person" : "people"}.`)
      setEmails("")
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't send those invitations.")
    } finally {
      setBusy(false)
    }
  }

  const isPrivate = room.privacy === "private" || room.is_public === false
  const publicLink = !isPrivate && code && typeof window !== "undefined" ? `${window.location.origin}/invite/${encodeURIComponent(code)}` : ""

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2 rounded-ds-inner bg-ds-text-on-card/10 p-4 sm:p-5">
        <h3 className="ds-display-sm">Invite link</h3>
        {isPrivate ? (
          link === undefined ? (
            <p className="ds-small text-ds-muted-on-card">Getting your invite link…</p>
          ) : link ? (
            <>
              <p className="ds-small text-ds-muted-on-card">Anyone with this link can join {room.name}. Share it only with people you want in.</p>
              <Input tone="light" aria-label="Invite link" readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
              <div className="flex flex-wrap gap-2">
                <Button size="md" onClick={() => void copy(link, "link")}>
                  {copied === "link" ? "Copied" : "Copy link"}
                </Button>
                {typeof navigator !== "undefined" && "share" in navigator ? (
                  <Button size="md" variant="outline" onClick={() => void share()}>
                    Share…
                  </Button>
                ) : null}
              </div>
            </>
          ) : (
            <p className="ds-small text-ds-muted-on-card">
              Only the circle&apos;s admins can see its invite link. You can still invite people by e-mail below.
            </p>
          )
        ) : (
          <>
            <p className="ds-small text-ds-muted-on-card">Anyone with this link can join {room.name}. People can also find it by searching its name.</p>
            {publicLink ? (
              <>
                <Input tone="light" aria-label="Invite link" readOnly value={publicLink} onFocus={(e) => e.currentTarget.select()} />
                <div className="flex flex-wrap gap-2">
                  <Button size="md" onClick={() => void copy(publicLink, "link")}>
                    {copied === "link" ? "Copied" : "Copy link"}
                  </Button>
                  {typeof navigator !== "undefined" && "share" in navigator ? (
                    <Button size="md" variant="outline" onClick={() => void navigator.share({ title: "Join my Al-Habl circle", url: publicLink }).catch(() => undefined)}>
                      Share…
                    </Button>
                  ) : null}
                </div>
              </>
            ) : null}
          </>
        )}
      </section>

      <section className="flex flex-col gap-2 rounded-ds-inner bg-ds-text-on-card/10 p-4 sm:p-5">
        <h3 className="ds-display-sm">Invite by e-mail</h3>
        <p className="ds-small text-ds-muted-on-card">Quran.Foundation e-mails each person a link to join. Separate addresses with commas or new lines.</p>
        <Textarea aria-label="E-mail addresses" value={emails} onChange={(e) => setEmails(e.target.value)} placeholder="name@example.com, another@example.com" className="min-h-20" />
        <div>
          <Button size="md" onClick={() => void sendEmails()} disabled={busy}>
            {busy ? "Sending…" : "Send invitations"}
          </Button>
        </div>
        {sent ? (
          <p role="status" className="ds-small font-semibold text-ds-accent-text">
            {sent}
          </p>
        ) : null}
        <FormError>{error}</FormError>
      </section>
    </div>
  )
}
