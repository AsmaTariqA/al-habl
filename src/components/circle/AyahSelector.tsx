"use client"

import { useEffect, useMemo, useState } from "react"
import { Button, Modal } from "@/components/ui"
import { getAllSurahs } from "@/lib/qf-api"
import { getTodayDayNumber } from "@/lib/circle-constants"
import { CHAPTER_VERSE_COUNTS } from "@/lib/quran-meta"
import type { Surah } from "@/types/quran"

const FIELD =
  "ds-focus h-11 w-full rounded-xl bg-ds-card px-4 text-base text-ds-text-on-card outline-none placeholder:text-ds-muted-on-card"

/**
 * Admin control: choose today's ayah (or return to the day-by-day rotation).
 * The chooser is a Modal (a native <dialog>), so it opens in the browser's top layer: it can never end up behind a
 * card, a notch or another pane, wherever the trigger button sits.
 */
export function AyahSelector({
  currentVerseKey,
  onSelect,
}: {
  currentVerseKey: string
  onSelect: (verseKey: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [surahs, setSurahs] = useState<Surah[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState("")
  const [surah, setSurah] = useState<Surah | null>(null)
  const [verse, setVerse] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open || surahs.length > 0) return
    let cancelled = false
    setLoading(true)
    getAllSurahs()
      .then((list) => !cancelled && setSurahs(list))
      .catch(() => !cancelled && setError("Couldn't load the surah list. Try again."))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [open, surahs.length])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return surahs
    return surahs.filter(
      (s) => s.name.toLowerCase().includes(q) || s.nameArabic?.includes(search.trim()) || String(s.number).includes(q),
    )
  }, [surahs, search])

  const maxVerse = surah ? CHAPTER_VERSE_COUNTS[surah.number - 1] : 0
  const verseNumber = Number(verse)
  const validVerse = Number.isInteger(verseNumber) && verseNumber >= 1 && verseNumber <= maxVerse

  function close() {
    setOpen(false)
    setSurah(null)
    setVerse("")
    setSearch("")
    setError(null)
  }

  async function save(body: { verse_key?: string; is_auto: boolean }) {
    setSaving(true)
    setError(null)
    try {
      const res = await fetch("/api/circle/daily-ayah", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      if (!res.ok) {
        setError("Couldn't save the ayah. Please try again.")
        return
      }
      const data = (await res.json().catch(() => ({}))) as { verse_key?: string }
      const key = body.verse_key ?? data.verse_key
      if (key) onSelect(key)
      close()
    } catch {
      setError("Couldn't save the ayah. Check your connection and try again.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {/* the same outline pill as "Manage circle" beside it; on a phone the two share the row equally */}
      <Button variant="outline" size="sm" className="max-sm:flex-1" onClick={() => setOpen(true)}>
        Set ayah
      </Button>

      <Modal open={open} onClose={close} title="Set today's ayah" description={`Admin only. Today's ayah is ${currentVerseKey}.`}>
        <div className="mt-6 flex flex-col gap-4 text-left">
          <button
            type="button"
            onClick={() => void save({ is_auto: true })}
            disabled={saving}
            className="ds-focus flex min-h-14 items-center justify-between gap-3 rounded-ds-inner bg-ds-card px-4 py-3 text-start text-ds-text-on-card disabled:opacity-50"
          >
            <span>
              <span className="block font-semibold">Auto-rotate</span>
              <span className="ds-caption block text-ds-muted-on-card">Follow the day-by-day plan (day {getTodayDayNumber()})</span>
            </span>
            <span className="ds-caption rounded-lg bg-ds-card-nested px-2 py-1 font-semibold">Day-based</span>
          </button>

          <div className="flex flex-col gap-2">
            <label htmlFor="ayah-search" className="ds-caption font-semibold">
              Choose a surah
            </label>
            <input
              id="ayah-search"
              className={FIELD}
              placeholder="Search by name or number…"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setSurah(null)
              }}
            />
            <ul className="max-h-52 list-none overflow-y-auto rounded-ds-inner bg-ds-card p-1" aria-label="Surahs">
              {loading ? (
                <li className="ds-small px-3 py-3 text-ds-muted-on-card">Loading surahs…</li>
              ) : filtered.length === 0 ? (
                <li className="ds-small px-3 py-3 text-ds-muted-on-card">No surah matches.</li>
              ) : (
                filtered.map((s) => {
                  const active = surah?.id === s.id
                  return (
                    <li key={s.id}>
                      <button
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setSurah(s)
                          setVerse("")
                        }}
                        className={`ds-focus flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-start text-sm ${
                          active ? "bg-ds-gold font-semibold text-ds-ink" : "text-ds-text-on-card hover:bg-ds-card-nested"
                        }`}
                      >
                        <span>
                          {s.number}. {s.name}
                        </span>
                        <span className={`ds-caption ${active ? "text-ds-ink" : "text-ds-muted-on-card"}`}>
                          {CHAPTER_VERSE_COUNTS[s.number - 1]} ayahs
                        </span>
                      </button>
                    </li>
                  )
                })
              )}
            </ul>
          </div>

          {surah ? (
            <div className="flex flex-col gap-2">
              <label htmlFor="ayah-number" className="ds-caption font-semibold">
                Ayah number in {surah.name} (1 to {maxVerse})
              </label>
              <input
                id="ayah-number"
                type="number"
                inputMode="numeric"
                min={1}
                max={maxVerse}
                className={FIELD}
                value={verse}
                onChange={(e) => setVerse(e.target.value)}
                placeholder={`1 to ${maxVerse}`}
              />
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="ds-small text-ds-danger">
              {error}
            </p>
          ) : null}

          <Button
            size="md"
            disabled={saving || !surah || !validVerse}
            onClick={() => surah && void save({ verse_key: `${surah.number}:${verseNumber}`, is_auto: false })}
          >
            {saving ? "Saving…" : surah && validVerse ? `Set ${surah.number}:${verseNumber} as today's ayah` : "Set today's ayah"}
          </Button>
        </div>
      </Modal>
    </>
  )
}
