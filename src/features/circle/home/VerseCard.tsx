"use client"

import { useEffect, useRef, useState } from "react"
import { Card, IconButton, cn } from "@/components/ui"
import { formatTime } from "./format"

/**
 * Today's ayah. Like the Study and Circle cards it carries its title as a tab in the notch; the tab is gold because
 * this is the card the whole circle gathers around.
 */
export type VerseCardProps = {
  verseKey: string
  chapterName?: string
  dayNumber: number
  arabic?: string
  translation?: string
  loading: boolean
  error?: string | null
  onRetry: () => void
  translations: Array<{ id: number; label: string }>
  translationId: number | null
  onTranslation: (id: number) => void
  audioUrl?: string
  onBookmark: () => void
  onCollection: () => void
  onNote: () => void
  bookmarkBusy?: boolean
  message?: string | null
  className?: string
}

const iconProps = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, "aria-hidden": true } as const
const LONG_TRANSLATION_THRESHOLD = 220

function PlayIcon({ playing }: { playing: boolean }) {
  return playing ? (
    <svg {...iconProps} fill="currentColor" stroke="none">
      <path d="M8 6h3v12H8zM13 6h3v12h-3z" />
    </svg>
  ) : (
    <svg {...iconProps} fill="currentColor" stroke="none">
      <path d="m8 6 10 6-10 6V6Z" />
    </svg>
  )
}

/**
 * One audio element per recitation (keyed by url, so a new ayah starts from a clean state). On a phone the player is a
 * full-width pill (the play button sits concentrically inside it); from sm it is the compact inline control.
 */
function Recitation({ url, className }: { url: string; className?: string }) {
  const audio = useRef<HTMLAudioElement | null>(null)
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)

  useEffect(() => {
    const el = new Audio(url)
    audio.current = el
    const loaded = () => {
      setDuration(el.duration)
      setReady(true)
    }
    const tick = () => setTime(el.currentTime)
    const ended = () => {
      setPlaying(false)
      setTime(0)
    }
    el.addEventListener("loadedmetadata", loaded)
    el.addEventListener("timeupdate", tick)
    el.addEventListener("ended", ended)
    return () => {
      el.pause()
      el.removeEventListener("loadedmetadata", loaded)
      el.removeEventListener("timeupdate", tick)
      el.removeEventListener("ended", ended)
    }
  }, [url])

  async function toggle() {
    const el = audio.current
    if (!el) return
    if (playing) {
      el.pause()
      setPlaying(false)
      return
    }
    try {
      await el.play()
      setPlaying(true)
    } catch {
      setPlaying(false)
    }
  }

  return (
    <div className={cn("flex min-w-0 items-center gap-3 max-sm:rounded-full max-sm:bg-ds-card-nested max-sm:p-1.5 max-sm:pr-4", className)}>
      <IconButton label={playing ? "Pause recitation" : "Play recitation"} variant="gold" size="md" onClick={() => void toggle()} disabled={!ready}>
        <PlayIcon playing={playing} />
      </IconButton>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <div
          role="progressbar"
          aria-label="Recitation progress"
          aria-valuemin={0}
          aria-valuenow={duration > 0 ? Math.round((time / duration) * 100) : 0}
          aria-valuemax={100}
          className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-ds-card-nested max-sm:bg-ds-card sm:w-44 sm:flex-none"
        >
          <div className="h-full rounded-full bg-ds-gold" style={{ width: duration > 0 ? `${(time / duration) * 100}%` : "0%" }} />
        </div>
        <span className="ds-caption whitespace-nowrap tabular-nums text-ds-muted-on-card">
          {formatTime(time)} / {formatTime(duration)}
        </span>
      </div>
    </div>
  )
}

const actionIcons = {
  bookmark: <path d="M7 4h10v16l-5-4-5 4V4Z" />,
  collection: (
    <>
      <rect x="4" y="5" width="6" height="6" rx="1.5" />
      <rect x="14" y="5" width="6" height="6" rx="1.5" />
      <rect x="4" y="14" width="6" height="6" rx="1.5" />
      <rect x="14" y="14" width="6" height="6" rx="1.5" />
    </>
  ),
  note: <path d="M7 4h10a2 2 0 0 1 2 2v12l-4-3H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z" />,
}

/** A long translation shows three lines, with a button to read all of it (and to fold it back). */
function Translation({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="min-w-0 flex-1">
      <p className={cn("ds-small italic text-ds-muted-on-card max-sm:text-base", !open && "line-clamp-3")}>{text}</p>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="ds-focus ds-small mt-1 min-h-9 rounded-lg pointer-coarse:min-h-11 font-semibold text-ds-accent-text underline underline-offset-4"
      >
        {open ? "Show less" : "Read full translation"}
      </button>
    </div>
  )
}

export function VerseCard(p: VerseCardProps) {
  return (
    <Card
      className={cn("flex flex-col gap-5 p-5 pt-17 sm:gap-3 sm:p-6 sm:pt-16", p.className)}
      role="region"
      aria-label={`Today's ayah, ${p.verseKey}`}
      notchPosition="top-left"
      notchTight
      notch={
        <h2 className="inline-flex h-11 items-center rounded-full bg-ds-gold px-4 text-sm font-semibold text-ds-ink sm:px-5 sm:text-base">
          Ayah
        </h2>
      }
    >
      {/*
        The header. On a phone it is a column: what the ayah is (surah, key, day), then the recitation as a full-width
        pill, and the three tools sit in the card's top right corner, level with the "Ayah" tab, where the band beside
        the tab used to be empty. From sm it is one row (recitation, label, tools) as before.
      */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:gap-y-2">
        <p className="ds-caption min-w-0 font-semibold uppercase tracking-[0.06em] text-ds-muted-on-card sm:order-2 sm:flex-1">
          {p.chapterName ?? "…"} · {p.verseKey} · Day {p.dayNumber}
        </p>

        {p.audioUrl ? <Recitation key={p.audioUrl} url={p.audioUrl} className="sm:order-1" /> : null}

        <div className="absolute right-2 top-1.5 flex items-center sm:static sm:order-3 sm:ml-auto sm:gap-1.5">
          <IconButton label="Bookmark this ayah" variant="ghost" size="md" onClick={p.onBookmark} disabled={p.bookmarkBusy}>
            <svg {...iconProps}>{actionIcons.bookmark}</svg>
          </IconButton>
          <IconButton label="Add this ayah to a collection" variant="ghost" size="md" onClick={p.onCollection}>
            <svg {...iconProps}>{actionIcons.collection}</svg>
          </IconButton>
          <IconButton label="Write a private note" variant="ghost" size="md" onClick={p.onNote}>
            <svg {...iconProps}>{actionIcons.note}</svg>
          </IconButton>
        </div>
      </div>

      <div className="flex flex-col gap-4 sm:gap-3">
        {p.loading ? (
          <span aria-hidden className="block h-20 animate-pulse rounded-ds-inner bg-ds-text-on-card/15" />
        ) : (
          <p dir="rtl" lang="ar" translate="no" className="font-arabic text-[clamp(1.5rem,2.3vw,2rem)] leading-[1.8] max-sm:text-[clamp(1.625rem,7vw,2rem)] max-sm:leading-[2.1]">
            {p.arabic}
          </p>
        )}

        <div className="flex flex-col gap-4 sm:gap-3 lg:flex-row lg:items-start lg:justify-between lg:gap-6">
          {p.error ? (
            <p role="alert" className="ds-small text-ds-danger-on-card">
              {p.error}{" "}
              <button type="button" onClick={p.onRetry} className="ds-focus font-semibold underline underline-offset-4">
                Try again
              </button>
            </p>
          ) : p.loading ? (
            <span aria-hidden className="block h-5 w-3/4 animate-pulse rounded-full bg-ds-text-on-card/15" />
          ) : p.translation && p.translation.length > LONG_TRANSLATION_THRESHOLD ? (
            <Translation key={`${p.verseKey}-${p.translationId ?? ""}`} text={p.translation} />
          ) : (
            <p className="ds-small min-w-0 flex-1 italic text-ds-muted-on-card max-sm:text-base">{p.translation}</p>
          )}

          {p.translations.length > 1 ? (
            // a phone gets one scrolling row (it reaches the card's edges, so it is clear there is more) instead of wrapped pills
            <div
              role="radiogroup"
              aria-label="Translation"
              className="flex gap-2 max-sm:-mx-5 max-sm:overflow-x-auto max-sm:px-5 max-sm:pb-1 max-sm:[scrollbar-width:none] sm:flex-wrap lg:shrink-0 lg:justify-end"
            >
              {p.translations.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={p.translationId === t.id}
                  onClick={() => p.onTranslation(t.id)}
                  className={cn(
                    "ds-focus ds-caption min-h-8 shrink-0 whitespace-nowrap rounded-full px-3 font-semibold transition-colors pointer-coarse:min-h-11",
                    p.translationId === t.id ? "bg-ds-gold text-ds-ink" : "bg-ds-card-nested text-ds-text-on-card hover:bg-ds-text-on-card/20"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {p.message ? (
        <p role="status" className="ds-small font-semibold text-ds-accent-text">
          {p.message}
        </p>
      ) : null}
    </Card>
  )
}
