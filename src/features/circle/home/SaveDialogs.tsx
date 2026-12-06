"use client"

import { useState } from "react"
import { Button, Input, Modal, Textarea, cn } from "@/components/ui"
import { FieldLabel, FormError, ModalPanel } from "@/features/profile/parts"
import { NOTE_MAX_LENGTH, NOTE_MIN_LENGTH } from "@/lib/circle-constants"
import type { VerseCollection } from "@/types/circle"

/**
 * The two private ways to keep an ayah besides a bookmark: a collection (QF collections API) and a note
 * (QF notes API). Presentational; the screen's owner performs the saves.
 */
export function CollectionModal({
  open,
  onClose,
  verseKey,
  collections,
  loading,
  onSave,
}: {
  open: boolean
  onClose: () => void
  verseKey: string
  collections: VerseCollection[]
  loading: boolean
  /** resolves with an error message, or nothing when saved */
  onSave: (choice: { collectionId: string | null; newName: string }) => Promise<string | void>
}) {
  const [selected, setSelected] = useState<string | null>(null)
  const [newName, setNewName] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    if (!selected && !newName.trim()) return setError("Choose a collection or name a new one.")
    setBusy(true)
    setError(null)
    const problem = await onSave({ collectionId: newName.trim() ? null : selected, newName: newName.trim() }).catch(() => "We couldn't save that. Please try again.")
    setBusy(false)
    if (problem) return setError(problem)
    setSelected(null)
    setNewName("")
  }

  return (
    <Modal open={open} onClose={onClose} title="Add to a collection" description={`Ayah ${verseKey}`}>
      <ModalPanel className="flex flex-col gap-4 p-5 sm:p-6">
        {loading ? (
          <p className="ds-small text-center text-ds-muted-on-card">Loading your collections…</p>
        ) : collections.length === 0 ? (
          <p className="ds-small text-center text-ds-muted-on-card">No collections yet. Name your first one below.</p>
        ) : (
          <ul className="flex max-h-56 list-none flex-col gap-2 overflow-y-auto" role="radiogroup" aria-label="Collections">
            {collections.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected === c.id}
                  onClick={() => {
                    setSelected(c.id)
                    setNewName("")
                  }}
                  className={cn(
                    "ds-focus flex min-h-12 w-full items-center justify-between gap-3 rounded-ds-inner px-4 text-left transition-colors",
                    selected === c.id ? "bg-ds-gold text-ds-ink" : "bg-ds-text-on-card/10 hover:bg-ds-text-on-card/20"
                  )}
                >
                  <span className="ds-small font-semibold">{c.name}</span>
                  <span className="ds-caption opacity-80">{c.verse_count} ayahs</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-col gap-2">
          <FieldLabel htmlFor="new-collection">Or start a new collection</FieldLabel>
          <Input
            id="new-collection"
            value={newName}
            onChange={(e) => {
              setNewName(e.target.value)
              if (e.target.value) setSelected(null)
            }}
            placeholder="Collection name"
            maxLength={60}
            className="mx-auto w-full max-w-[26rem]"
          />
        </div>
        <FormError>{error}</FormError>
        <div className="flex justify-center">
          <Button size="lg" onClick={() => void save()} disabled={busy}>
            {busy ? "Saving…" : "Save to collection"}
          </Button>
        </div>
      </ModalPanel>
    </Modal>
  )
}

export function NoteModal({
  open,
  onClose,
  verseKey,
  onSave,
}: {
  open: boolean
  onClose: () => void
  verseKey: string
  /** resolves with an error message, or nothing when saved */
  onSave: (body: string) => Promise<string | void>
}) {
  const [body, setBody] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Quran.Foundation refuses notes shorter than 6 characters, so say so up front instead of after a failed save
  const length = body.trim().length
  const tooShort = length < NOTE_MIN_LENGTH

  async function save() {
    if (tooShort || busy) return
    setBusy(true)
    setError(null)
    const problem = await onSave(body.trim()).catch(() => "We couldn't save that. Please try again.")
    setBusy(false)
    if (problem) return setError(problem)
    setBody("")
  }

  return (
    <Modal open={open} onClose={onClose} title="A private note" description={`Only you can read notes on ${verseKey}`}>
      <ModalPanel className="flex flex-col gap-4 p-5 sm:p-6">
        <FieldLabel htmlFor="note-body">Your note</FieldLabel>
        <div className="mx-auto flex w-full max-w-lg flex-col gap-2">
          <Textarea
            id="note-body"
            value={body}
            onChange={(e) => {
              setBody(e.target.value)
              if (error) setError(null)
            }}
            maxLength={NOTE_MAX_LENGTH}
            aria-describedby="note-hint"
            placeholder="What do you want to remember about this ayah?"
            className="min-h-32"
          />
          <div id="note-hint" className="ds-caption flex justify-between gap-3 text-ds-muted-on-card">
            <span>{tooShort ? `Write at least ${NOTE_MIN_LENGTH} characters to save.` : "Private to you."}</span>
            <span aria-hidden className="tabular-nums">
              {length.toLocaleString("en-US")} / {NOTE_MAX_LENGTH.toLocaleString("en-US")}
            </span>
          </div>
        </div>
        <FormError>{error}</FormError>
        <div className="flex justify-center">
          <Button size="lg" onClick={() => void save()} disabled={busy || tooShort}>
            {busy ? "Saving…" : "Save note"}
          </Button>
        </div>
      </ModalPanel>
    </Modal>
  )
}
