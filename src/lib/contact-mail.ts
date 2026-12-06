import { buildContactEmail, type ContactInput } from "@/lib/contact"

/**
 * Hands one contact message to Resend (https://resend.com/docs/api-reference/emails/send-email) for delivery to the
 * owner's inbox. Server only: it needs the secret API key. `reply_to` is the visitor, so "Reply" answers them.
 *
 * A failure reports the HTTP status, Resend's error name and its explanation, with every email address, the API key and
 * the visitor's name masked, so nothing the visitor typed (and no secret) can reach a log.
 */
export const RESEND_URL = "https://api.resend.com/emails"
/** Resend's free test sender. It only delivers to the address the Resend account was created with. */
export const DEFAULT_FROM = "Al-Habl Contact <onboarding@resend.dev>"

export type MailResult = { ok: true } | { ok: false; status: number; reason?: string; detail?: string }

/**
 * Resend's own words ("API key is invalid", "Invalid `from` field…") are what tell the owner which setting to fix, so
 * they are logged, but never with an address, a secret or anything the visitor typed in them.
 */
export function safeDetail(message: unknown, hide: string[]): string | undefined {
  if (typeof message !== "string") return undefined
  let text = message
  for (const value of hide) if (value.length >= 3) text = text.split(value).join("<hidden>")
  text = text.replace(/[^\s<>()"'`,;:]+@[^\s<>()"'`,;:]+/g, "<email>").replace(/\s+/g, " ").trim()
  return text ? text.slice(0, 200) : undefined
}

export async function sendContactMail({
  apiKey,
  to,
  from,
  input,
}: {
  apiKey: string
  to: string
  from?: string
  input: ContactInput
}): Promise<MailResult> {
  const mail = buildContactEmail(input)
  // a value pasted into .env.local often carries a stray space or line break
  const key = apiKey.trim()
  const recipient = to.trim()
  try {
    const response = await fetch(RESEND_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: from?.trim() || DEFAULT_FROM,
        to: [recipient],
        reply_to: input.email,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
      }),
      signal: AbortSignal.timeout(10_000),
    })
    if (response.ok) return { ok: true }
    const body = (await response.json().catch(() => null)) as { name?: unknown; message?: unknown } | null
    return {
      ok: false,
      status: response.status,
      reason: typeof body?.name === "string" ? body.name : undefined,
      detail: safeDetail(body?.message, [input.name, input.email, key, recipient]),
    }
  } catch (error) {
    return { ok: false, status: 0, reason: error instanceof Error ? error.name : "unknown" }
  }
}
