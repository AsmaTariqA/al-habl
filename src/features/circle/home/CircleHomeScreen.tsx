"use client"

import { useRef, useState } from "react"
import type { ReactNode } from "react"
import { Button, Chip } from "@/components/ui"
import { CircleAdminModal, type AdminTab } from "@/features/circle/admin/CircleAdminModal"
import { getTodayLens, type Lens } from "@/lib/circle-constants"
import type { Chapter, Comment, Post, Room, RoomMember, Tafsir, Verse, VerseCollection } from "@/types/circle"
import { CircleSidebar, CircleTopBar } from "./CircleHeader"
import { CirclePane, MIN_REFLECTION } from "./CirclePane"
import type { LibrarianAnswer } from "./LibrarianPanel"
import { CollectionModal, NoteModal } from "./SaveDialogs"
import { StudyPane } from "./StudyPane"
import { VerseCard } from "./VerseCard"

/**
 * Circle Home (docs/app-flow.md, step 3): a sidebar and one column that scrolls as a page. The ayah card comes first,
 * then the study (lenses, tafsir, words, Librarian; capped in height with its own scroll so a long tafsir never buries
 * what follows), then the reflection section (composer and the circle's reflections) beneath it. Purely presentational:
 * CircleHomeView feeds it Quran.Foundation data, the design preview feeds it fixtures.
 */
export type CircleHomeScreenProps = {
  room: Room | null
  /** the circle itself is still loading */
  roomLoading: boolean
  members: RoomMember[]
  posts: Post[]
  feedLoading: boolean
  feedError: string | null
  userId: string | null
  commentsByPost: Record<string, Comment[]>
  loadingComments: Record<string, boolean>
  submitting: boolean

  ayah: {
    verseKey: string
    dayNumber: number
    verse: Verse | null
    chapter: Chapter | null
    audioUrl?: string
    loading: boolean
    error: string | null
    onRetry: () => void
    /** admin control to choose another ayah */
    selector?: ReactNode
  }
  tafsir: { data: Tafsir | null; loading: boolean; load: () => void }

  actions: {
    like: (postId: string) => void
    loadComments: (postId: string) => void
    addComment: (postId: string, body: string) => Promise<unknown>
    /** deletes the person's own reflection; resolves null when it is gone, or a message when it could not be */
    remove: (postId: string) => Promise<string | null>
    /** resolves true when the reflection was posted */
    post: (body: string, lens: Lens, refs: string[]) => Promise<boolean>
    ask: (question: string, lens: Lens, translationText: string) => Promise<LibrarianAnswer>
    /** resolves with a short message for the verse card */
    bookmark: () => Promise<string>
    loadCollections: () => Promise<VerseCollection[]>
    saveToCollection: (choice: { collectionId: string | null; newName: string }) => Promise<string | void>
    saveNote: (body: string) => Promise<string | void>
    /** refresh the circle after an admin change */
    refreshCircle: () => void
    /** after leaving the circle */
    left: () => void
  }
}

export function CircleHomeScreen(p: CircleHomeScreenProps) {
  const { ayah, actions } = p
  const [lens, setLens] = useState<Lens>(() => getTodayLens())
  const [draft, setDraft] = useState("")
  const [refs, setRefs] = useState<string[]>([])
  const [postedNote, setPostedNote] = useState<string | null>(null)
  const [translationId, setTranslationId] = useState<number | null>(null)
  const composerRef = useRef<HTMLTextAreaElement>(null)

  const [message, setMessage] = useState<string | null>(null)
  const [bookmarkBusy, setBookmarkBusy] = useState(false)
  const [modal, setModal] = useState<"collection" | "note" | null>(null)
  const [collections, setCollections] = useState<VerseCollection[]>([])
  const [collectionsLoading, setCollectionsLoading] = useState(false)
  const [adminTab, setAdminTab] = useState<AdminTab | null>(null)

  const room = p.room
  const me = p.userId ? p.members.find((member) => member.user_id === p.userId) : undefined
  // the owner manages the circle; an admin (or the owner) can also set the day's ayah
  const isOwner = Boolean(room && (room.is_owner || me?.is_owner || (p.userId && room.created_by === p.userId)))
  const isAdmin = Boolean(room && (isOwner || room.is_admin || me?.is_admin))

  const translations = ayah.verse?.translations ?? []
  const activeTranslation = translations.find((t) => t.id === translationId) ?? translations[0] ?? null

  function flash(text: string) {
    setMessage(text)
    window.setTimeout(() => setMessage(null), 2500)
  }

  async function bookmark() {
    setBookmarkBusy(true)
    flash(await actions.bookmark().catch(() => "Bookmarking is unavailable right now."))
    setBookmarkBusy(false)
  }

  async function openCollections() {
    setModal("collection")
    setCollectionsLoading(true)
    setCollections(await actions.loadCollections().catch(() => []))
    setCollectionsLoading(false)
  }

  function reflect() {
    const box = composerRef.current
    box?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
    box?.focus({ preventScroll: true })
  }

  async function post() {
    const body = draft.trim()
    if (body.length < MIN_REFLECTION) return
    if (await actions.post(body, lens, refs)) {
      setDraft("")
      setRefs([])
      setLens(getTodayLens())
      setPostedNote("Posted")
      window.setTimeout(() => setPostedNote(null), 2000)
    }
  }

  if (!p.roomLoading && !room) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-ds-page px-6 text-center text-ds-text">
        <h1 className="ds-display-md">No circle found</h1>
        <p className="ds-body max-w-[28rem] text-ds-text-muted">You haven&apos;t joined a circle yet, or yours couldn&apos;t be loaded.</p>
        <Button href="/profile">Go to your profile</Button>
      </div>
    )
  }

  return (
    <div className="flex min-h-dvh bg-ds-page text-ds-text">
      <CircleSidebar />

      <main className="mx-auto flex w-full min-w-0 max-w-[1480px] flex-1 flex-col gap-4 px-3 pb-[calc(var(--tabbar-h)+2.5rem)] pt-3 sm:px-6 lg:pt-6 xl:px-10">
        <CircleTopBar />

        {/* The circle's name and type; for an admin, the two admin controls under it on a phone (sharing the row equally, so
            neither is hidden or pushed off screen), and to the right of it from sm. */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <h1 className="ds-title min-w-0 sm:truncate">{p.roomLoading ? "…" : room?.name}</h1>
            {room?.privacy ? <Chip tone="paper">{room.privacy}</Chip> : null}
          </div>
          {isAdmin ? (
            <div className="flex items-center gap-2" role="group" aria-label="Circle admin">
              {ayah.selector}
              {isOwner ? (
                <Button variant="outline" size="sm" className="max-sm:flex-1" onClick={() => setAdminTab("details")}>
                  Manage circle
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>

        <VerseCard
          verseKey={ayah.verseKey}
          chapterName={ayah.chapter?.name_simple}
          dayNumber={ayah.dayNumber}
          arabic={ayah.verse?.text_uthmani}
          translation={activeTranslation?.text}
          loading={ayah.loading}
          error={ayah.error}
          onRetry={ayah.onRetry}
          translations={translations.map((t) => ({ id: t.id, label: t.resource_name }))}
          translationId={activeTranslation?.id ?? null}
          onTranslation={setTranslationId}
          audioUrl={ayah.audioUrl}
          onBookmark={() => void bookmark()}
          bookmarkBusy={bookmarkBusy}
          onCollection={() => void openCollections()}
          onNote={() => setModal("note")}
          message={message}
        />

        <StudyPane
          dayNumber={ayah.dayNumber}
          lens={lens}
          onLens={setLens}
          verse={ayah.verse}
          verseLoading={ayah.loading}
          tafsir={p.tafsir.data}
          tafsirLoading={p.tafsir.loading}
          onNeedTafsir={p.tafsir.load}
          ask={(question) => actions.ask(question, lens, activeTranslation?.text ?? "")}
          onReflect={reflect}
        />

        <CirclePane
          posts={p.posts}
          loading={p.feedLoading}
          error={p.feedError}
          userId={p.userId}
          commentsByPost={p.commentsByPost}
          loadingComments={p.loadingComments}
          onLike={actions.like}
          onLoadComments={actions.loadComments}
          onAddComment={actions.addComment}
          onDelete={actions.remove}
          composer={{
            value: draft,
            onChange: setDraft,
            lens,
            onLens: setLens,
            submitting: p.submitting,
            message: postedNote,
            onSubmit: () => void post(),
            refs,
            onRefs: setRefs,
          }}
          composerRef={composerRef}
        />
      </main>

      <CollectionModal
        open={modal === "collection"}
        onClose={() => setModal(null)}
        verseKey={ayah.verseKey}
        collections={collections}
        loading={collectionsLoading}
        onSave={async (choice) => {
          const problem = await actions.saveToCollection(choice)
          if (!problem) {
            setModal(null)
            flash("Added to your collection")
          }
          return problem
        }}
      />
      <NoteModal
        open={modal === "note"}
        onClose={() => setModal(null)}
        verseKey={ayah.verseKey}
        onSave={async (body) => {
          const problem = await actions.saveNote(body)
          if (!problem) {
            setModal(null)
            flash("Note saved")
          }
          return problem
        }}
      />

      {room && adminTab ? (
        <CircleAdminModal
          open
          onClose={() => setAdminTab(null)}
          room={room}
          members={p.members}
          userId={p.userId}
          initialTab={adminTab}
          onChanged={actions.refreshCircle}
          onLeft={actions.left}
        />
      ) : null}
    </div>
  )
}
