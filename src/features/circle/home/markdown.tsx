import type { ReactNode } from "react"
import { stripStrayMarks } from "@/lib/study-format"

/**
 * The Librarian answers in light markdown (## headings, - lists, > quotes, **bold**). This renders it as real elements
 * (no dangerouslySetInnerHTML) in the card's own type scale. Tool-call leftovers the model sometimes emits
 * (<invoke>, "Let me …" preambles) and stray emphasis marks are stripped first.
 */
export function cleanResponseText(input: string) {
  let text = input
    .replace(/<invoke[^>]*>[\s\S]*?<\/invoke>/g, "")
    .replace(/<function_calls[^>]*>[\s\S]*?<\/function_calls>/g, "")
    .replace(/<parameter[^>]*>[\s\S]*?<\/parameter>/g, "")
    .replace(/<[^>]+>/g, "")

  const lines = text.split("\n")
  let start = 0
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i].trim().toLowerCase()
    if (line.startsWith("i'll") || line.startsWith("let me") || line.startsWith("based on")) start = i + 1
    else if (line) break
  }
  text = lines.slice(start).join("\n")
  return stripStrayMarks(text)
}

// a run of Arabic letters (with its marks and the spaces between its words)
const ARABIC = /[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]+(?:[\s‌‍]+[؀-ۿݐ-ݿࢠ-ࣿﭐ-﷿ﹰ-﻿]+)*/g

/** Plain text, with every Arabic run set in the Arabic face and read right to left, and unpaired ** marks dropped. */
function plain(text: string, keyBase: string): ReactNode[] {
  const clean = text.replace(/\*\*|__/g, "")
  const parts: ReactNode[] = []
  let last = 0
  let n = 0
  for (const match of clean.matchAll(ARABIC)) {
    const at = match.index ?? 0
    if (at > last) parts.push(clean.slice(last, at))
    parts.push(
      // Arabic has no italic: inside a quote or an emphasised phrase the browser would only slant it
      <span key={`${keyBase}-ar${n++}`} lang="ar" dir="rtl" translate="no" className="font-arabic text-[1.3em] leading-none not-italic">
        {match[0]}
      </span>,
    )
    last = at + match[0].length
  }
  if (last < clean.length) parts.push(clean.slice(last))
  return parts
}

function inline(text: string): ReactNode[] {
  const parts: ReactNode[] = []
  const pattern = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`)/g
  let last = 0
  let key = 0
  for (const match of text.matchAll(pattern)) {
    const at = match.index ?? 0
    if (at > last) parts.push(...plain(text.slice(last, at), `t${key++}`))
    const token = match[0]
    if (token.startsWith("**")) parts.push(<strong key={key++}>{plain(token.slice(2, -2), `b${key}`)}</strong>)
    else if (token.startsWith("`")) parts.push(<code key={key++} className="rounded bg-ds-text-on-card/10 px-1.5 py-0.5 text-[0.9em]">{token.slice(1, -1)}</code>)
    else parts.push(<em key={key++}>{plain(token.slice(1, -1), `i${key}`)}</em>)
    last = at + token.length
  }
  if (last < text.length) parts.push(...plain(text.slice(last), `t${key++}`))
  return parts
}

export function Markdown({ text }: { text: string }) {
  const lines = cleanResponseText(text).split("\n")
  const blocks: ReactNode[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const key = blocks.length

    if (/^#{1,4} /.test(line)) {
      blocks.push(
        <h4 key={key} className="ds-title mt-2 first:mt-0">
          {inline(line.replace(/^#{1,4} /, ""))}
        </h4>
      )
      i += 1
    } else if (/^[-*] /.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^[-*] /.test(lines[i])) items.push(lines[i++].slice(2))
      blocks.push(
        <ul key={key} className="ml-5 list-disc space-y-1">
          {items.map((item, n) => (
            <li key={n}>{inline(item)}</li>
          ))}
        </ul>
      )
    } else if (/^\d+\. /.test(line)) {
      const items: string[] = []
      while (i < lines.length && /^\d+\. /.test(lines[i])) items.push(lines[i++].replace(/^\d+\. /, ""))
      blocks.push(
        <ol key={key} className="ml-5 list-decimal space-y-1">
          {items.map((item, n) => (
            <li key={n}>{inline(item)}</li>
          ))}
        </ol>
      )
    } else if (/^> ?/.test(line)) {
      const quoted: string[] = []
      while (i < lines.length && /^> ?/.test(lines[i])) quoted.push(lines[i++].replace(/^> ?/, ""))
      blocks.push(
        <blockquote key={key} className="border-s-2 border-ds-text-on-card/30 ps-4 italic text-ds-muted-on-card">
          {inline(quoted.join(" "))}
        </blockquote>
      )
    } else if (line.trim()) {
      blocks.push(<p key={key}>{inline(line)}</p>)
      i += 1
    } else {
      i += 1
    }
  }
  return <div className="ds-small flex min-w-0 flex-col gap-3 break-words leading-7">{blocks}</div>
}
