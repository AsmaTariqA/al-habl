import { NextRequest, NextResponse } from "next/server"
import { CONTACT_HONEYPOT, validateContact } from "@/lib/contact"
import { sendContactMail } from "@/lib/contact-mail"

/**
 * POST /api/contact: a message from the contact form goes straight to the owner's inbox through Resend.
 *
 *   RESEND_API_KEY      secret API key (re_…)
 *   CONTACT_TO_EMAIL    the inbox that receives the messages
 *   CONTACT_FROM_EMAIL  optional sender, e.g. "Al-Habl <contact@your-domain>" once that domain is verified in Resend.
 *                       Without it Resend's test sender is used, which only delivers to the Resend account's own address.
 *
 * Nothing is stored and nothing the visitor typed is logged. Guards: same-origin only, a hidden honeypot field, a small
 * per-IP rate limit (best effort: every server instance keeps its own count) and a size cap.
 */

const MAX_BODY_CHARS = 16_000
const WINDOW_MS = 10 * 60_000
const MAX_PER_WINDOW = 5
const recent = new Map<string, number[]>()

function reply(status: number, body: Record<string, unknown>) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })
}

/** Browsers always send Origin on a POST. A request from another site is refused; one with no Origin is not a browser. */
function sameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin")
  if (!origin) return true
  try {
    const host = new URL(origin).host
    return host === request.headers.get("host") || host === request.headers.get("x-forwarded-host")
  } catch {
    return false
  }
}

function overLimit(ip: string) {
  const now = Date.now()
  const times = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  if (times.length >= MAX_PER_WINDOW) {
    recent.set(ip, times)
    return true
  }
  recent.set(ip, [...times, now])
  // keep the map small: forget visitors whose last message is outside the window
  if (recent.size > 2000) for (const [key, list] of recent) if (list.every((t) => now - t >= WINDOW_MS)) recent.delete(key)
  return false
}

export async function POST(request: NextRequest) {
  if (!sameOrigin(request)) return reply(403, { error: "This request was not allowed." })

  let body: Record<string, unknown> = {}
  try {
    const raw = await request.text()
    if (raw.length > MAX_BODY_CHARS) return reply(413, { error: "That message is too long." })
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed === "object" && parsed !== null) body = parsed as Record<string, unknown>
  } catch {
    return reply(400, { error: "That request could not be read." })
  }

  // a filled honeypot is a bot: answer as if it worked, and send nothing
  const trap = body[CONTACT_HONEYPOT]
  if (typeof trap === "string" && trap.trim() !== "") return reply(200, { ok: true })

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "local"
  if (overLimit(ip)) return reply(429, { error: "You've sent a few messages already. Please try again in a few minutes." })

  const check = validateContact(body)
  if (!check.ok) return reply(400, { error: "Please check the highlighted fields.", errors: check.errors })

  const apiKey = process.env.RESEND_API_KEY
  const to = process.env.CONTACT_TO_EMAIL
  if (!apiKey || !to) {
    console.error("Contact form: RESEND_API_KEY or CONTACT_TO_EMAIL is not set, so the message was not sent.")
    return reply(503, { error: "Messages can't be sent from here right now. Please try again later." })
  }

  const sent = await sendContactMail({ apiKey, to, from: process.env.CONTACT_FROM_EMAIL, input: check.value })
  if (!sent.ok) {
    const why = [sent.reason, sent.detail].filter(Boolean).join(": ")
    console.error(`Contact form: Resend did not accept the message (status ${sent.status}${why ? `, ${why}` : ""}).`)
    return reply(502, { error: "We couldn't send your message right now. Please try again in a moment." })
  }
  return reply(200, { ok: true })
}
