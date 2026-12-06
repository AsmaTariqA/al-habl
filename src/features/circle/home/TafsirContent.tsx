"use client"

import { useMemo } from "react"

/**
 * Quran.Foundation returns tafsir as an HTML string. It is parsed with the browser's own parser (scripts never run)
 * into plain heading/paragraph blocks and rendered as React elements, so the tags never show up as text and no
 * HTML is injected.
 */
type Block = { type: "heading" | "paragraph"; text: string }

function parse(raw: string): Block[] {
  if (!raw) return []
  if (typeof DOMParser === "undefined") return [{ type: "paragraph", text: raw.replace(/<[^>]*>/g, "") }]

  const doc = new DOMParser().parseFromString(raw, "text/html")
  const blocks: Block[] = []
  doc.body.childNodes.forEach((node) => {
    const text = node.textContent?.trim()
    if (!text) return
    if (node.nodeType === Node.TEXT_NODE) blocks.push({ type: "paragraph", text })
    else if (node.nodeType === Node.ELEMENT_NODE) blocks.push({ type: /^h[1-6]$/i.test((node as Element).tagName) ? "heading" : "paragraph", text })
  })
  if (blocks.length === 0) {
    const stripped = raw.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()
    if (stripped) blocks.push({ type: "paragraph", text: stripped })
  }
  return blocks
}

const PREVIEW = 360

export function TafsirContent({ raw, collapsed }: { raw: string; collapsed: boolean }) {
  const blocks = useMemo(() => parse(raw), [raw])

  if (collapsed) {
    const text = blocks.filter((b) => b.type === "paragraph").map((b) => b.text).join(" ")
    return (
      <p className="ds-small leading-7 text-ds-muted-on-card">
        {text.slice(0, PREVIEW).trim()}
        {text.length > PREVIEW ? "…" : ""}
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-3 lg:block lg:columns-2 lg:gap-8 lg:space-y-3">
      {blocks.map((block, i) =>
        block.type === "heading" ? (
          <h4 key={i} className="ds-title mt-1 break-after-avoid first:mt-0">
            {block.text}
          </h4>
        ) : (
          <p key={i} className="ds-small leading-7 text-ds-muted-on-card">
            {block.text}
          </p>
        )
      )}
    </div>
  )
}
