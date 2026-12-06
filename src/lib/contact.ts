/**
 * The contact form: the rules the screen and /api/contact both apply, and the email that lands in the owner's inbox.
 * Pure (no Node or browser APIs), so the form can check a message before sending it and the route can check it again.
 */

export const CONTACT_TOPICS = [
  { value: "question", label: "A question" },
  { value: "bug", label: "Something isn't working" },
  { value: "idea", label: "An idea or feedback" },
  { value: "other", label: "Something else" },
] as const

export type ContactTopic = (typeof CONTACT_TOPICS)[number]["value"]

export const CONTACT_LIMITS = { name: 80, email: 254, messageMin: 10, message: 4000 } as const

/** A field real visitors never see. Bots that fill every input fill it, and their message is quietly dropped. */
export const CONTACT_HONEYPOT = "hp_website"

export type ContactInput = { name: string; email: string; topic: ContactTopic; message: string }
export type ContactField = "name" | "email" | "topic" | "message"
export type ContactErrors = Partial<Record<ContactField, string>>
export type ContactCheck = { ok: true; value: ContactInput } | { ok: false; errors: ContactErrors }

// something@something.tld: no spaces, and none of the characters that could split an address or a header
const EMAIL = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]{2,}$/
// every control character except a tab and a newline
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f]/g

function read(value: unknown) {
  return typeof value === "string" ? value : ""
}

/** Checks and tidies a message: a name on one line, a plausible email, a known topic, a message of a sensible length. */
export function validateContact(raw: unknown): ContactCheck {
  const source = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {}
  // the name goes into the email subject, so it is forced onto one line
  const name = read(source.name).replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim()
  const email = read(source.email).trim()
  const message = read(source.message).replace(/\r\n?/g, "\n").replace(CONTROL, "").trim()
  const topic = CONTACT_TOPICS.find((t) => t.value === read(source.topic))

  const errors: ContactErrors = {}
  if (!name) errors.name = "Please tell us your name."
  else if (name.length > CONTACT_LIMITS.name) errors.name = `Keep your name under ${CONTACT_LIMITS.name} characters.`

  if (!email) errors.email = "Please enter your email so we can reply."
  else if (email.length > CONTACT_LIMITS.email || !EMAIL.test(email)) errors.email = "That email address doesn't look right."

  if (!topic) errors.topic = "Choose what your message is about."

  if (message.length < CONTACT_LIMITS.messageMin) errors.message = `Write at least ${CONTACT_LIMITS.messageMin} characters so we can help.`
  else if (message.length > CONTACT_LIMITS.message) errors.message = `Keep your message under ${CONTACT_LIMITS.message.toLocaleString("en-US")} characters.`

  if (!topic || Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, value: { name, email, topic: topic.value, message } }
}

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;")
}

/** The email the owner receives. Replying to it answers the visitor (the route sets Reply-To). Everything typed is escaped. */
export function buildContactEmail(input: ContactInput, sentAt: Date = new Date()) {
  const topic = CONTACT_TOPICS.find((t) => t.value === input.topic)?.label ?? "Message"
  const subject = `[Al-Habl] ${topic} from ${input.name}`.replace(/[\r\n]+/g, " ").slice(0, 150)
  const when = sentAt.toISOString()

  const text = [
    "New message from the Al-Habl contact form",
    "",
    `Name:  ${input.name}`,
    `Email: ${input.email}`,
    `Topic: ${topic}`,
    `Sent:  ${when}`,
    "",
    input.message,
    "",
    "Reply to this email to answer them directly.",
  ].join("\n")

  const html = [
    "<p><strong>New message from the Al-Habl contact form</strong></p>",
    `<p>Name: ${escapeHtml(input.name)}<br>Email: <a href="mailto:${escapeHtml(input.email)}">${escapeHtml(input.email)}</a><br>Topic: ${escapeHtml(topic)}<br>Sent: ${when}</p>`,
    `<p style="white-space:pre-wrap">${escapeHtml(input.message)}</p>`,
    "<p><em>Reply to this email to answer them directly.</em></p>",
  ].join("\n")

  return { subject, text, html }
}
