"use client"

import { useEffect, useRef, useState } from "react"
import type { FormEvent, ReactNode } from "react"
import { AuthShell } from "@/components/auth/AuthShell"
import { Button, Card, cn } from "@/components/ui"
import { CONTACT_HONEYPOT, CONTACT_LIMITS, CONTACT_TOPICS, validateContact, type ContactErrors, type ContactTopic } from "@/lib/contact"

/**
 * /contact: name, email, what it is about and a message, posted to /api/contact, which mails it to the owner's inbox.
 * The same validateContact the route applies runs here first, so mistakes are explained next to the field.
 */

// transparent fields with a visible border, like the composer: never a white block on a dark card
const field =
  "ds-focus w-full rounded-xl border bg-transparent px-4 text-base text-ds-text-on-card outline-none transition-colors placeholder:text-ds-muted-on-card"
const fieldBorder = (bad: boolean) => (bad ? "border-ds-danger-on-card/70" : "border-ds-text-on-card/25 focus:border-ds-text-on-card/55")

function Field({ id, label, error, children }: { id: string; label: string; error?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="ds-small font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="ds-caption text-ds-danger-on-card">
          {error}
        </p>
      ) : null}
    </div>
  )
}

function ContactCard() {
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [topic, setTopic] = useState<ContactTopic>("question")
  const [message, setMessage] = useState("")
  const [trap, setTrap] = useState("")
  const [errors, setErrors] = useState<ContactErrors>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle")
  const thanksRef = useRef<HTMLHeadingElement>(null)

  // an error goes away as soon as the visitor edits that field
  const clear = (field: "name" | "email" | "message") => setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current))

  // after sending, move focus to the confirmation so a screen reader announces it
  useEffect(() => {
    if (status === "sent") thanksRef.current?.focus()
  }, [status])

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (status === "sending") return
    setFailure(null)

    const check = validateContact({ name, email, topic, message })
    if (!check.ok) {
      setErrors(check.errors)
      const first = (["name", "email", "message"] as const).find((f) => check.errors[f])
      if (first) document.getElementById(`contact-${first}`)?.focus()
      return
    }
    setErrors({})
    setStatus("sending")
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...check.value, [CONTACT_HONEYPOT]: trap }),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; errors?: ContactErrors }
      if (res.ok && data.ok) {
        setStatus("sent")
        return
      }
      if (data.errors) setErrors(data.errors)
      setFailure(data.error ?? "We couldn't send your message. Please try again.")
    } catch {
      setFailure("We couldn't reach the server. Check your connection and try again.")
    }
    setStatus("idle")
  }

  function again() {
    setName("")
    setEmail("")
    setTopic("question")
    setMessage("")
    setTrap("")
    setErrors({})
    setFailure(null)
    setStatus("idle")
  }

  const sending = status === "sending"
  const length = message.trim().length

  return (
    <Card
      className="ds-swap flex flex-col gap-4 px-4 pb-4 pt-[4.5rem] sm:px-6 sm:pb-6 lg:pt-[5rem]"
      notchPosition="top-left"
      notch={<h1 className="ds-display-md px-2 pb-1 text-ds-text">Contact us</h1>}
    >
      {status === "sent" ? (
        <Card tone="nested" radius="md" className="flex flex-col items-start gap-4 p-6 sm:p-8">
          <h2 ref={thanksRef} tabIndex={-1} className="ds-display-sm outline-none">
            Message sent
          </h2>
          <p role="status" className="ds-body text-ds-muted-on-card">
            Thank you{name.trim() ? `, ${name.trim()}` : ""}. We read every message, and we&apos;ll reply to {email.trim() || "you"} by email.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button size="md" onClick={again}>
              Send another message
            </Button>
            <Button size="md" variant="outline" href="/" className="text-ds-accent-text">
              Back to home
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <p className="ds-body text-ds-muted-on-card">
            A question, something that isn&apos;t working, or an idea for your circle. Write to us and we&apos;ll reply by email.
          </p>

          <form onSubmit={(e) => void submit(e)} noValidate>
            <Card
              tone="nested"
              radius="md"
              notchPosition="bottom-right"
              notchTone="surface"
              notchTight
              notch={
                <Button type="submit" size="md" disabled={sending} aria-busy={sending}>
                  {sending ? "Sending…" : "Send message"}
                </Button>
              }
              className="flex flex-col gap-5 px-4 pb-0 pt-5 sm:px-6 sm:pt-6"
            >
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="contact-name" label="Your name" error={errors.name}>
                  <input
                    id="contact-name"
                    name="name"
                    autoComplete="name"
                    maxLength={CONTACT_LIMITS.name}
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value)
                      clear("name")
                    }}
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby={errors.name ? "contact-name-error" : undefined}
                    className={cn(field, "h-12", fieldBorder(Boolean(errors.name)))}
                  />
                </Field>
                <Field id="contact-email" label="Your email" error={errors.email}>
                  <input
                    id="contact-email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    maxLength={CONTACT_LIMITS.email}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value)
                      clear("email")
                    }}
                    aria-invalid={Boolean(errors.email)}
                    aria-describedby={errors.email ? "contact-email-error" : undefined}
                    className={cn(field, "h-12", fieldBorder(Boolean(errors.email)))}
                  />
                </Field>
              </div>

              <fieldset className="flex flex-col gap-2">
                <legend className="ds-small mb-1.5 font-semibold">What is it about?</legend>
                <div className="flex flex-wrap gap-2">
                  {CONTACT_TOPICS.map((t) => (
                    <label key={t.value} className="ds-focus-within cursor-pointer rounded-full">
                      <input
                        type="radio"
                        name="topic"
                        value={t.value}
                        checked={topic === t.value}
                        onChange={() => setTopic(t.value)}
                        className="peer sr-only"
                      />
                      <span className="ds-small block rounded-full border border-ds-text-on-card/25 px-4 py-2 transition-colors hover:bg-ds-text-on-card/10 peer-checked:border-transparent peer-checked:bg-ds-gold peer-checked:font-semibold peer-checked:text-ds-ink">
                        {t.label}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <Field id="contact-message" label="Your message" error={errors.message}>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={6}
                  maxLength={CONTACT_LIMITS.message}
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value)
                    clear("message")
                  }}
                  aria-invalid={Boolean(errors.message)}
                  aria-describedby={errors.message ? "contact-message-error" : undefined}
                  className={cn(field, "min-h-36 resize-y py-3 leading-7", fieldBorder(Boolean(errors.message)))}
                />
                <p aria-hidden className="ds-caption text-right tabular-nums text-ds-muted-on-card">
                  {length.toLocaleString("en-US")} / {CONTACT_LIMITS.message.toLocaleString("en-US")}
                </p>
              </Field>

              {/* the honeypot: out of sight and out of the tab order, so only a bot fills it */}
              <div aria-hidden="true" className="sr-only">
                <label>
                  Leave this field empty
                  <input type="text" name={CONTACT_HONEYPOT} tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
                </label>
              </div>

              {failure ? (
                <p role="alert" className="ds-small rounded-ds-inner border border-ds-danger-on-card/40 bg-ds-danger-on-card/10 px-4 py-3 text-ds-danger-on-card">
                  {failure}
                </p>
              ) : null}

              {/* sits beside the Send button in the card's corner, level with it */}
              <p className="ds-caption flex min-h-14.5 items-center pr-44 text-ds-muted-on-card">We use your email only to reply.</p>
            </Card>
          </form>
        </>
      )}
    </Card>
  )
}

export function ContactView() {
  return (
    <AuthShell>
      <ContactCard />
    </AuthShell>
  )
}
