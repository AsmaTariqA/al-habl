"use client"

import { useState } from "react"
import { Button, Card, cn } from "@/components/ui"
import { LENSES, LENS_LABELS, LENS_PROMPTS, getTodayLens, type Lens } from "@/lib/circle-constants"
import type { Tafsir, Verse } from "@/types/circle"
import { LibrarianPanel, type LibrarianAnswer } from "./LibrarianPanel"
import { TafsirContent } from "./TafsirContent"
import { PaneTabs, type PaneTab } from "./PaneTabs"

/**
 * The study side of the circle: the five lenses, tafsir, word by word, and the Librarian, as tabs inside one card
 * that scrolls on its own (so reading never pushes the community off screen).
 */
export type StudyTab = "lens" | "tafsir" | "words" | "librarian"

const TABS: Array<PaneTab<StudyTab>> = [
  { key: "lens", label: "Lens" },
  { key: "tafsir", label: "Tafsir" },
  { key: "words", label: "Words" },
  { key: "librarian", label: "AI" },
]

export type StudyPaneProps = {
  dayNumber: number
  lens: Lens
  onLens: (lens: Lens) => void
  verse: Verse | null
  verseLoading: boolean
  tafsir: Tafsir | null
  tafsirLoading: boolean
  onNeedTafsir: () => void
  ask: (question: string) => Promise<LibrarianAnswer>
  onReflect: () => void
  className?: string
}

function LensTab({ dayNumber, lens, onLens }: Pick<StudyPaneProps, "dayNumber" | "lens" | "onLens">) {
  const prompts = LENS_PROMPTS[lens]
  const featured = prompts[(dayNumber - 1) % prompts.length]
  const supportingPrompts = prompts.filter((prompt) => prompt !== featured)
  const today = getTodayLens()
  return (
    <div className="flex flex-col gap-4">
      {/* the five lenses as equal tiles: two across on a phone, five across from tablet up (no ragged wrapping) */}
      <div role="radiogroup" aria-label="Lens" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {LENSES.map((item, index) => {
          const active = lens === item
          return (
            <button
              key={item}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onLens(item)}
              className={cn(
                "ds-focus ds-small relative flex min-h-14 items-center justify-center rounded-ds-inner border px-2 py-2 text-center font-semibold leading-tight transition-colors",
                index === LENSES.length - 1 && "col-span-2 sm:col-span-1",
                active ? "border-transparent bg-ds-gold text-ds-ink" : "border-ds-text-on-card/20 text-ds-text-on-card hover:bg-ds-text-on-card/10"
              )}
            >
              {LENS_LABELS[item]}
              {item === today ? (
                <>
                  <span aria-hidden className={cn("absolute right-2.5 top-2.5 h-2 w-2 rounded-full", active ? "bg-ds-ink" : "bg-ds-gold")} />
                  <span className="sr-only"> (today&apos;s lens)</span>
                </>
              ) : null}
            </button>
          )
        })}
      </div>

      {/* key re-mounts the block so the prompt eases in when the lens changes */}
      <div key={lens} className="ds-swap flex flex-col gap-3 rounded-ds-inner border border-ds-text-on-card/20 bg-ds-card-nested p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p className="ds-eyebrow uppercase text-ds-accent-text">{LENS_LABELS[lens]}</p>
          {lens === today ? (
            <p className="ds-caption inline-flex items-center gap-2 font-semibold text-ds-accent-text">
              <span aria-hidden className="h-2 w-2 rounded-full bg-ds-gold" />
              Today&apos;s lens
            </p>
          ) : (
            <p className="ds-caption text-ds-muted-on-card">Today: {LENS_LABELS[today]}</p>
          )}
        </div>
        <p className="ds-body-lg font-medium">{featured}</p>

        {supportingPrompts.length > 0 ? (
          <details className="border-t border-ds-text-on-card/15 pt-3">
            <summary className="ds-focus ds-caption w-fit cursor-pointer rounded-md font-semibold text-ds-accent-text pointer-coarse:py-3.5">More prompts ({supportingPrompts.length})</summary>
            <ul className="mt-3 flex list-none flex-col gap-2.5">
              {supportingPrompts.map((prompt) => (
                <li key={prompt} className="ds-small flex gap-3 text-ds-muted-on-card">
                  <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-ds-gold" />
                  {prompt}
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>
    </div>
  )
}

function TafsirTab({ tafsir, loading }: { tafsir: Tafsir | null; loading: boolean }) {
  const [full, setFull] = useState(false)
  return (
    <div className="flex flex-col gap-3 rounded-ds-inner bg-ds-card-nested p-5">
      <p className="ds-eyebrow uppercase text-ds-accent-text">{tafsir?.resource_name || "Ibn Kathir"}</p>
      {loading ? (
        <div className="flex flex-col gap-2" aria-busy>
          {["100%", "90%", "75%"].map((w) => (
            <span key={w} aria-hidden className="block h-4 animate-pulse rounded-full bg-ds-text-on-card/15" style={{ width: w }} />
          ))}
        </div>
      ) : tafsir?.text ? (
        <>
          <TafsirContent raw={tafsir.text} collapsed={!full} />
          <div>
            <Button variant="outline" size="sm" onClick={() => setFull((v) => !v)} className="text-ds-accent-text" aria-expanded={full}>
              {full ? "Show less" : "Read the full tafsir"}
            </Button>
          </div>
        </>
      ) : (
        <p className="ds-small text-ds-muted-on-card">Tafsir is not available for this ayah right now.</p>
      )}
    </div>
  )
}

function WordsTab({ verse, loading }: { verse: Verse | null; loading: boolean }) {
  if (loading) return <span aria-hidden className="block h-40 animate-pulse rounded-ds-inner bg-ds-text-on-card/15" />
  if (!verse?.words?.length) return <p className="ds-small text-ds-muted-on-card">Word by word is not available for this ayah.</p>
  return (
    // dir=rtl makes the grid itself flow right to left, so the first word of the ayah sits top-right
    <ul dir="rtl" className="grid list-none grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2">
      {verse.words.map((word) => (
        <li key={word.position} className="flex flex-col items-center gap-1 rounded-ds-inner bg-ds-card-nested p-3 text-center">
          <span dir="rtl" lang="ar" translate="no" className="font-arabic text-2xl leading-[1.8]">
            {word.text_uthmani}
          </span>
          <span dir="ltr" className="ds-caption text-ds-muted-on-card">
            {word.translation.text}
          </span>
        </li>
      ))}
    </ul>
  )
}

export function StudyPane(p: StudyPaneProps) {
  const [tab, setTab] = useState<StudyTab>("lens")

  function choose(next: StudyTab) {
    setTab(next)
    if (next === "tafsir") p.onNeedTafsir()
  }

  return (
    <Card
      className={cn("relative flex max-h-[36rem] min-h-0 flex-col pt-16", p.className)}
      role="region"
      aria-label="Study"
      notchPosition="top-left"
      notchTight
      notchClassName="max-w-full overflow-x-auto"
      notch={<PaneTabs label="Study" tabs={TABS} value={tab} onChange={choose} idPrefix="study" />}
    >
      <div
        id={`study-panel-${tab}`}
        role="tabpanel"
        aria-labelledby={`study-tab-${tab}`}
        tabIndex={0}
        className="min-h-0 flex-1 overflow-y-auto px-4 pb-5 pt-1 sm:px-6"
      >
        {tab === "lens" ? <LensTab dayNumber={p.dayNumber} lens={p.lens} onLens={p.onLens} /> : null}
        {tab === "tafsir" ? <TafsirTab tafsir={p.tafsir} loading={p.tafsirLoading} /> : null}
        {tab === "words" ? <WordsTab verse={p.verse} loading={p.verseLoading} /> : null}
        {tab === "librarian" ? <LibrarianPanel lens={p.lens} ask={p.ask} onReflect={p.onReflect} /> : null}
      </div>

      {/* from the study straight to the composer below */}
      <div className="flex shrink-0 justify-end border-t border-ds-border px-4 py-3 sm:px-6">
        <Button size="sm" onClick={p.onReflect}>
          Reflect on this
        </Button>
      </div>
    </Card>
  )
}
