"use client"

import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Button, Input, Modal, cn } from "@/components/ui"
import { fetchVerseByKey, getAllSurahs } from "@/lib/qf-api"
import type { Bookmark, Note, VerseCollection } from "@/types/circle"
import { FormError, ModalPanel, countLabel } from "../parts"

/**
 * Archive: everything the user saved on Quran.Foundation, in one dialog with three tabs
 * (Bookmarks / Collections / Notes, docs/app-flow.md). Read-only lists plus "new collection".
 */
export type ArchiveTab = "bookmarks" | "collections" | "notes"

const TABS: Array<{ key: ArchiveTab; label: string }> = [
  { key: "bookmarks", label: "Bookmarks" },
  { key: "collections", label: "Collections" },
  { key: "notes", label: "Notes" },
]

const row = "rounded-ds-inner bg-ds-text-on-card/10 p-4"

function useSurahNames() {
  return useQuery({ queryKey: ["content", "surahs"], queryFn: getAllSurahs, staleTime: 24 * 60 * 60 * 1000 })
}

function surahLabel(verseKey: string, names: Array<{ id: number; name: string }> | undefined) {
  const id = Number(verseKey.split(":")[0])
  const name = names?.find((s) => s.id === id)?.name
  return name ? `${name} ${verseKey}` : verseKey
}

function savedOn(iso: string) {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
}

/** The ayah text, fetched only when the row is opened. */
function AyahPreview({ verseKey }: { verseKey: string }) {
  const q = useQuery({ queryKey: ["content", "verse", verseKey], queryFn: () => fetchVerseByKey(verseKey), staleTime: 60 * 60 * 1000 })
  if (q.isPending) return <p className="ds-small mt-3 text-ds-muted-on-card">Loading the ayah…</p>
  if (!q.data) return <p className="ds-small mt-3 text-ds-muted-on-card">We couldn&apos;t load this ayah right now.</p>
  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-ds-border pt-3">
      <p lang="ar" dir="rtl" className="font-[family-name:var(--font-arabic)] text-[1.6rem] leading-[1.9]">
        {q.data.text_uthmani}
      </p>
      {q.data.translations[0]?.text ? (
        // translations from Quran.Foundation can carry markup; show it as plain text
        <p className="ds-small text-ds-muted-on-card">{q.data.translations[0].text.replace(/<[^>]+>/g, "")}</p>
      ) : null}
    </div>
  )
}

function BookmarkRow({ bookmark, names }: { bookmark: Bookmark; names: ReturnType<typeof useSurahNames>["data"] }) {
  const [open, setOpen] = useState(false)
  return (
    <li className={row}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="ds-title text-ds-accent-text">{surahLabel(bookmark.verse_key, names)}</p>
          <p className="ds-caption text-ds-muted-on-card">Saved {savedOn(bookmark.created_at)}</p>
        </div>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="ds-focus ds-small min-h-11 shrink-0 rounded-full px-3 font-semibold underline underline-offset-4"
        >
          {open ? "Hide ayah" : "Show ayah"}
        </button>
      </div>
      {open ? <AyahPreview verseKey={bookmark.verse_key} /> : null}
    </li>
  )
}

export function ArchiveModal({
  open,
  onClose,
  tab,
  onTab,
  bookmarks,
  collections,
  notes,
  onCreateCollection,
}: {
  open: boolean
  onClose: () => void
  tab: ArchiveTab
  onTab: (tab: ArchiveTab) => void
  bookmarks: Bookmark[]
  collections: VerseCollection[]
  notes: Note[]
  onCreateCollection: (name: string) => Promise<void>
}) {
  const surahs = useSurahNames()
  const [name, setName] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const counts: Record<ArchiveTab, number> = { bookmarks: bookmarks.length, collections: collections.length, notes: notes.length }

  async function addCollection() {
    if (!name.trim()) return setError("Name the collection first.")
    setBusy(true)
    setError(null)
    try {
      await onCreateCollection(name.trim())
      setName("")
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't create that collection.")
    } finally {
      setBusy(false)
    }
  }

  const empty = (title: string, body: string) => (
    <li className="px-4 py-10 text-center">
      <p className="ds-title text-ds-accent-text">{title}</p>
      <p className="ds-small mt-1 text-ds-muted-on-card">{body}</p>
    </li>
  )

  return (
    <Modal open={open} onClose={onClose} size="lg" title="Archive" description="Everything you've saved and reflected on, from your Quran.Foundation account.">
      <ModalPanel className="flex flex-col gap-4 p-4 sm:p-6">
        <div role="tablist" aria-label="Archive sections" className="flex flex-wrap justify-center gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              id={`archive-tab-${t.key}`}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              aria-controls="archive-panel"
              onClick={() => onTab(t.key)}
              className={cn(
                "ds-focus inline-flex min-h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors",
                tab === t.key ? "bg-ds-gold text-ds-ink" : "bg-ds-text-on-card/10 text-ds-text-on-card hover:bg-ds-text-on-card/20"
              )}
            >
              {t.label}
              <span className="ds-caption font-semibold">{countLabel(counts[t.key])}</span>
            </button>
          ))}
        </div>

        <ul
          id="archive-panel"
          role="tabpanel"
          aria-labelledby={`archive-tab-${tab}`}
          className="flex max-h-[24rem] list-none flex-col gap-3 overflow-y-auto"
        >
          {tab === "bookmarks" &&
            (bookmarks.length === 0
              ? empty("No bookmarks yet", "Bookmark an ayah in your circle and it appears here.")
              : bookmarks.map((b) => <BookmarkRow key={b.id || b.verse_key} bookmark={b} names={surahs.data} />))}

          {tab === "collections" &&
            (collections.length === 0
              ? empty("No collections yet", "Group ayahs into meaningful sets. Create your first one below.")
              : collections.map((c) => (
                  <li key={c.id} className={cn(row, "flex items-center justify-between gap-3")}>
                    <p className="ds-title">{c.name}</p>
                    <p className="ds-caption text-ds-muted-on-card">
                      {c.verse_count} {c.verse_count === 1 ? "ayah" : "ayahs"}
                    </p>
                  </li>
                )))}

          {tab === "notes" &&
            (notes.length === 0
              ? empty("No notes yet", "Notes you write on an ayah stay private and appear here.")
              : notes.map((n) => (
                  <li key={n.id} className={row}>
                    <p className="ds-title text-ds-accent-text">{surahLabel(n.verse_key, surahs.data)}</p>
                    <p className="ds-body mt-1 whitespace-pre-line">{n.body}</p>
                    <p className="ds-caption mt-2 text-ds-muted-on-card">{savedOn(n.created_at)}</p>
                  </li>
                )))}
        </ul>

        {tab === "collections" ? (
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault()
              void addCollection()
            }}
          >
            <Input aria-label="New collection name" placeholder="New collection name…" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="flex-1" />
            <Button type="submit" disabled={busy} className="justify-center">
              {busy ? "Creating…" : "Create collection"}
            </Button>
          </form>
        ) : null}
        <FormError>{error}</FormError>
      </ModalPanel>
    </Modal>
  )
}
