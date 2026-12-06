"use client"

import { useRouter } from "next/navigation"
import { useEffect, useState, useSyncExternalStore } from "react"
import { AyahSelector } from "@/components/circle/AyahSelector"
import { useAyah } from "@/hooks/useAyah"
import { useCircle } from "@/hooks/useCircle"
import { getClientAccessToken } from "@/lib/client-access"
import { addToCollection, bookmarkVerse, createCollection, createNote, getCollections } from "@/lib/qf-api"
import { session } from "@/lib/session"
import { CircleHomeScreen } from "./home/CircleHomeScreen"

/**
 * Circle Home wired to Quran.Foundation: the circle (room, members, posts, comments, likes) comes from useCircle, the
 * ayah, audio and tafsir from useAyah, saves go to the QF bookmarks, collections and notes APIs, and the Librarian is
 * the app's own /api/study route. The layout lives in home/CircleHomeScreen.
 */

/** Browser-only values (read through useSyncExternalStore, so the server render and hydration agree). */
const noSubscribe = () => () => {}
const useBrowserValue = (read: () => string | null) => useSyncExternalStore(noSubscribe, read, () => null)

/** Drop cached verses that no longer match a newly chosen ayah, so a stale one cannot come back on the next visit. */
function forgetStaleVerses(verseKey: string) {
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith("qf_daily_ayah:")) continue
      const raw = localStorage.getItem(key)
      try {
        const cached = raw ? (JSON.parse(raw) as { verse?: { verse_key?: string } }) : null
        if (cached?.verse?.verse_key !== verseKey) localStorage.removeItem(key)
      } catch {
        localStorage.removeItem(key)
      }
    }
  } catch {
    /* localStorage may be unavailable */
  }
}

const NEEDS_SIGN_IN = "Please sign in again."

export function CircleHomeView() {
  const router = useRouter()
  const storedRoomId = useBrowserValue(() => session.getRoomId())
  const userId = useBrowserValue(() => session.getUserId())
  const [foundRoomId, setFoundRoomId] = useState<string | null>(null)
  const [overrideVerseKey, setOverrideVerseKey] = useState<string | undefined>(undefined)

  // a visitor without a remembered circle gets their first one, or goes back to the profile hub to pick
  useEffect(() => {
    if (storedRoomId) return
    let cancelled = false
    fetch("/api/circle")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { room?: { id: string } | null } | null) => {
        if (cancelled) return
        if (data?.room?.id) {
          session.setRoomId(data.room.id)
          setFoundRoomId(data.room.id)
        } else router.replace("/profile")
      })
      .catch(() => !cancelled && router.replace("/profile"))
    return () => {
      cancelled = true
    }
  }, [storedRoomId, router])
  const roomId = storedRoomId ?? foundRoomId

  const ayah = useAyah(overrideVerseKey)
  const circle = useCircle(roomId)

  async function withToken<T>(run: (token: string) => Promise<T>): Promise<T> {
    const token = await getClientAccessToken()
    if (!token) throw new Error(NEEDS_SIGN_IN)
    return run(token)
  }

  return (
    <CircleHomeScreen
      room={circle.room}
      roomLoading={!roomId || (circle.loading && !circle.room)}
      members={circle.members}
      posts={circle.posts}
      feedLoading={circle.loading}
      feedError={circle.error}
      userId={userId}
      commentsByPost={circle.commentsByPost}
      loadingComments={circle.loadingComments}
      submitting={circle.submitting}
      ayah={{
        verseKey: ayah.verseKey,
        dayNumber: ayah.dayNumber,
        verse: ayah.verse,
        chapter: ayah.chapter,
        audioUrl: ayah.audio?.url,
        loading: ayah.loading,
        error: ayah.error,
        onRetry: () => void ayah.fetchVerse(),
        selector: (
          <AyahSelector
            currentVerseKey={ayah.verseKey}
            onSelect={(verseKey) => {
              forgetStaleVerses(verseKey)
              setOverrideVerseKey(verseKey)
            }}
          />
        ),
      }}
      tafsir={{ data: ayah.tafsir, loading: ayah.tafsirLoading, load: () => void ayah.fetchTafsirForToday() }}
      actions={{
        like: (postId) => void circle.likePost(postId),
        loadComments: (postId) => void circle.loadComments(postId),
        addComment: circle.addComment,
        remove: circle.deleteReflection,
        // the reflection is filed against the ayah the circle is looking at (useAyah's key is the single source of truth)
        post: async (body, lens, refs) => Boolean(await circle.postReflection(body, lens, ayah.verseKey, refs)),
        ask: async (question, lens, translationText) => {
          const res = await fetch("/api/study", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ verseKey: ayah.verseKey, lens, arabicText: ayah.verse?.text_uthmani ?? "", translationText, question }),
          })
          const data = (await res.json().catch(() => ({}))) as { response?: string; sources?: string; error?: string }
          if (!res.ok || data.error || !data.response) throw new Error(data.error || "Something went wrong. Please try again.")
          return { response: data.response, sources: data.sources ?? "" }
        },
        bookmark: async () => {
          const saved = await withToken((t) => bookmarkVerse(t, ayah.verseKey)).catch(() => null)
          return saved ? "Ayah bookmarked" : "Bookmarking is unavailable right now."
        },
        loadCollections: () => withToken((t) => getCollections(t)).then((items) => items ?? []),
        saveToCollection: async ({ collectionId, newName }) => {
          try {
            const token = await getClientAccessToken()
            if (!token) return NEEDS_SIGN_IN
            let id = collectionId
            if (!id && newName) id = (await createCollection(token, newName))?.id ?? null
            if (!id) return "We couldn't create that collection. Please try again."
            const added = await addToCollection(token, id, ayah.verseKey)
            return added ? undefined : "Collections are unavailable right now."
          } catch {
            return "Collections are unavailable right now."
          }
        },
        saveNote: async (body) => {
          try {
            // createNote says why a note was refused (too short, signed out, rate limited…), and the dialog shows it
            const result = await withToken((t) => createNote(t, ayah.verseKey, body))
            return result.ok ? undefined : result.message
          } catch (e) {
            return e instanceof Error && e.message === NEEDS_SIGN_IN ? NEEDS_SIGN_IN : "Notes are unavailable right now."
          }
        },
        refreshCircle: () => void circle.fetchRoom(),
        left: () => {
          session.clearRoomId()
          window.location.href = "/profile"
        },
      }}
    />
  )
}
