"use client"

import { useEffect, useRef, useState } from "react"
import { Button, Card, Textarea } from "@/components/ui"
import { LENS_LABELS, type Lens } from "@/lib/circle-constants"
import { cleanSources } from "@/lib/study-format"
import { Markdown } from "./markdown"

/**
 * "Go deeper": the Librarian surfaces classical scholarship for the chosen lens (api/study, backed by Quran.Foundation
 * tafsir and morphology tools). It never writes the reflection for you.
 */
export type LibrarianAnswer = { response: string; sources: string }

const PLACEHOLDERS: Record<Lens, string> = {
  vocabulary: "Ask about word meanings, word order, or what makes this phrasing unique…",
  structure: "Ask about the revelation, the people and places, or creation in this ayah…",
  context: "Ask what this ayah asks of you, or how to live it…",
  audience: "Ask how this ayah connects to the verses around it, or to the rest of the Quran…",
  relevance: "Ask for the principle behind this ayah, and where else it applies…",
}

export function LibrarianPanel({ lens, ask, onReflect }: { lens: Lens; ask: (question: string) => Promise<LibrarianAnswer>; onReflect: () => void }) {
  const [question, setQuestion] = useState("")
  const [asked, setAsked] = useState("")
  const [answer, setAnswer] = useState<LibrarianAnswer | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Card does not take a ref, so the answer sits in a plain wrapper that we can scroll to
  const resultRef = useRef<HTMLDivElement>(null)

  // bring the answer into view when it arrives (the study panel scrolls on its own)
  useEffect(() => {
    if (!answer) return
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    resultRef.current?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" })
  }, [answer])

  async function submit() {
    if (busy) return
    const text = question.trim()
    setBusy(true)
    setError(null)
    setAnswer(null)
    try {
      setAnswer(await ask(text))
      setAsked(text)
      setQuestion("")
    } catch (e) {
      setError(e instanceof Error ? e.message : "The Librarian could not be reached. Check your connection.")
    } finally {
      setBusy(false)
    }
  }

  const sources = answer ? cleanSources(answer.sources) : ""

  return (
    // one readable column: the question on top, the scholars' answer straight under it
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <p className="ds-small text-ds-muted-on-card">
        The Librarian brings you what the scholars said, for the <span className="font-semibold text-ds-accent-text">{LENS_LABELS[lens]}</span>. The reflection is yours to write.
      </p>

      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <Textarea
          aria-label="Ask the Librarian"
          tone="nested"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault()
              void submit()
            }
          }}
          placeholder={PLACEHOLDERS[lens]}
          disabled={busy}
          className="min-h-20"
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="ds-caption text-ds-muted-on-card">Leave it blank for a short study guide on this lens.</p>
          <Button type="submit" size="md" disabled={busy}>
            {busy ? "Searching the sources…" : "Search the sources"}
          </Button>
        </div>
      </form>

      {error ? (
        <p role="alert" className="ds-small rounded-ds-inner bg-ds-text-on-card/10 px-4 py-3 text-ds-danger-on-card">
          {error}
        </p>
      ) : null}

      <div ref={resultRef} className="empty:hidden">
        {busy ? (
          <div role="status" className="flex flex-col gap-3 rounded-ds-inner bg-ds-card-nested p-5">
            <p className="ds-eyebrow uppercase text-ds-accent-text">Looking through the tafsir…</p>
            {["100%", "92%", "78%"].map((w) => (
              <span key={w} aria-hidden className="block h-4 animate-pulse rounded-full bg-ds-text-on-card/15" style={{ width: w }} />
            ))}
          </div>
        ) : answer ? (
          <Card
            tone="nested"
            radius="md"
            notchPosition="top-left"
            notchTone="surface"
            notch={<span className="ds-eyebrow px-2 uppercase text-ds-accent-text">From the scholars</span>}
            className="flex flex-col gap-4 p-5 pt-16 sm:p-6 sm:pt-16"
          >
            {asked ? <p className="ds-caption text-ds-muted-on-card break-words">You asked: “{asked}”</p> : null}
            <Markdown text={answer.response} />
            {sources ? (
              <div className="flex flex-col gap-1 border-t border-ds-border pt-3">
                <p className="ds-eyebrow uppercase text-ds-muted-on-card">Sources</p>
                <p className="ds-caption break-words text-ds-muted-on-card">{sources}</p>
              </div>
            ) : null}
            <div>
              <Button variant="outline" size="sm" onClick={onReflect} className="text-ds-accent-text">
                Now write your reflection
              </Button>
            </div>
          </Card>
        ) : null}
      </div>
    </div>
  )
}
