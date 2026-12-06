"use client"

import { useSearchParams } from "next/navigation"
import { useState, useSyncExternalStore } from "react"
import { MobileTabBar } from "@/components/layout/MobileTabBar"
import { Button } from "@/components/ui"
import { CircleHomeScreen } from "@/features/circle/home/CircleHomeScreen"
import type { Comment, Post, Room, RoomMember, Tafsir, Verse } from "@/types/circle"
import { LONG_AYAHS } from "./long-ayahs"

/**
 * Fixture-driven Circle Home (temporary, like the rest of /design-system): every state can be reviewed without a
 * Quran.Foundation login. ?state=empty (no reflections), ?state=loading, ?role=member (no admin controls),
 * ?ayah=2:255 or ?ayah=2:282 (a long ayah, to check the ayah card's layout).
 * The admin view shows a "Set ayah" button (inert, see below) and the recitation player, as in the app.
 * Saves, the Librarian and the admin dialogs call the real APIs, so without a login they show their error states.
 */
const ME = "user-1"
const NAMES = ["Amina", "Yusuf", "Maryam", "Idris", "Hafsa"]

const VERSE: Verse = {
  verse_key: "1:2",
  verse_number: 2,
  text_uthmani: "ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ",
  translations: [
    { id: 131, resource_name: "Dr. Mustafa Khattab", text: "All praise is for Allah—Lord of all worlds," },
    { id: 20, resource_name: "Saheeh International", text: "[All] praise is [due] to Allah, Lord of the worlds -" },
  ],
  words: [
    { position: 1, text_uthmani: "ٱلْحَمْدُ", translation: { text: "All praise" }, transliteration: { text: "al-ḥamdu" } },
    { position: 2, text_uthmani: "لِلَّهِ", translation: { text: "is for Allah" }, transliteration: { text: "lillāhi" } },
    { position: 3, text_uthmani: "رَبِّ", translation: { text: "Lord" }, transliteration: { text: "rabbi" } },
    { position: 4, text_uthmani: "ٱلْعَـٰلَمِينَ", translation: { text: "of the worlds" }, transliteration: { text: "l-ʿālamīna" } },
  ],
}

const TAFSIR: Tafsir = {
  verse_key: "1:2",
  resource_name: "Tafsir Ibn Kathir",
  text:
    "<h2>The meaning of Al-Hamd</h2><p>Praise is for Allah alone, the Lord of all that exists. Ibn Jarir said that praise of Allah means thanking Him and glorifying Him by mentioning His beautiful names and attributes, and thanking Him for His favors.</p>" +
    "<h2>Lord of the worlds</h2><p>The worlds are everything that exists besides Allah. Each kind of creation is a world of its own: the world of humankind, of the jinn, of the angels, of the animals and of the plants. All of them are in need of their Lord.</p>" +
    "<p>Praise comes before everything else in the Opening because it teaches the servant where to begin: with gratitude for what has already been given, before asking for anything more.</p>",
}

const mkRoom = (privacy: Room["privacy"], admin: boolean): Room => ({
  id: "r1",
  name: "Juz 3 Study",
  member_count: 5,
  created_by: admin ? ME : "someone-else",
  created_at: "2026-09-01T00:00:00Z",
  is_public: privacy === "public",
  privacy,
  invite_code: "juz-3-study",
  url: "juz-3-study",
  is_owner: admin,
  is_admin: admin,
  is_member: true,
})

const MEMBERS: RoomMember[] = NAMES.map((name, i) => ({
  user_id: i === 0 ? ME : `user-${i + 1}`,
  username: name,
  joined_at: "2026-09-01T00:00:00Z",
  has_reflected_today: i < 3,
  is_owner: i === 0,
  is_admin: i === 0 || i === 3,
}))

const BODIES = [
  "Al-hamd comes before any request. I noticed that the Fatiha teaches me to begin with what I already have, not with what I want. Gratitude first changes how the rest of the prayer feels.",
  "Rabb is not only 'Lord', it is the one who nurtures and brings something to its completion. So 'Lord of the worlds' means every world is being raised by Him, including mine.",
  "I keep coming back to the word order: praise is for Allah, and only then the description of who He is. The praise does not depend on the description.",
  "Short one: I said it slowly three times today and it was a different sentence each time.",
  "The lens question about changing points: what would change if I treated every unexpected thing today as part of being raised by a Lord who is gentle with the worlds?",
  "Sharing a note from last week's discussion: the plural 'worlds' includes worlds we have no idea about. That alone makes the praise feel too big for words.",
]
const LENS_KEYS = ["context", "vocabulary", "vocabulary", "relevance", "relevance", "structure"]
const AGES_H = [0.4, 1, 3, 5, 26, 30]

const COMMENTS: Record<string, Comment[]> = {
  "post-0": [{ id: "c1", post_id: "post-0", user_id: "user-2", username: "Yusuf", body: "I love that: gratitude first. I will try it tomorrow.", created_at: new Date().toISOString() }],
}

function buildPosts(now: number, empty: boolean): Post[] {
  if (empty) return []
  return BODIES.map((body, i) => ({
    id: `post-${i}`,
    room_id: "r1",
    user_id: i === 0 ? ME : `user-${(i % 4) + 2}`,
    username: i === 0 ? "Amina" : NAMES[(i % 4) + 1],
    body,
    tags: [LENS_KEYS[i], "1:2"],
    lens: LENS_KEYS[i],
    verse_key: "1:2",
    created_at: new Date(now - AGES_H[i] * 3_600_000).toISOString(),
    like_count: [4, 2, 1, 0, 3, 5][i],
    comment_count: i === 0 ? 1 : i === 1 ? 2 : 0,
    liked_by_me: i === 1,
  }))
}

const CHAPTERS: Record<string, { id: number; name_simple: string }> = {
  "1": { id: 1, name_simple: "Al-Fatihah" },
  "2": { id: 2, name_simple: "Al-Baqarah" },
}

/** the recitation file for a verse key on Quran.Foundation's audio host (Mishary Alafasy, the app's reciter) */
function audioFor(verseKey: string) {
  const [surah, ayah] = verseKey.split(":")
  return `https://verses.quran.foundation/Alafasy/mp3/${surah.padStart(3, "0")}${ayah.padStart(3, "0")}.mp3`
}

const noSubscribe = () => () => {}
const useMounted = () => useSyncExternalStore(noSubscribe, () => true, () => false)

export function CirclePreview() {
  const params = useSearchParams()
  const mounted = useMounted()
  const state = params.get("state")
  const member = params.get("role") === "member"
  const privacy = (params.get("privacy") as Room["privacy"] | null) ?? "closed"
  const [posts, setPosts] = useState<Post[] | null>(null)
  const [now] = useState(() => Date.now())

  if (!mounted) return null
  const list = posts ?? buildPosts(now, state === "empty")
  const verse = LONG_AYAHS[params.get("ayah") ?? ""] ?? VERSE

  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

  return (
    <>
    <MobileTabBar current="/circle" />
    <CircleHomeScreen
      room={state === "loading" ? null : mkRoom(privacy, !member)}
      roomLoading={state === "loading"}
      members={state === "loading" ? [] : MEMBERS}
      posts={list}
      feedLoading={state === "loading"}
      feedError={null}
      userId={ME}
      commentsByPost={COMMENTS}
      loadingComments={{}}
      submitting={false}
      ayah={{
        verseKey: verse.verse_key,
        dayNumber: 14,
        verse: state === "loading" ? null : verse,
        chapter: CHAPTERS[verse.verse_key.split(":")[0]],
        audioUrl: state === "loading" ? undefined : audioFor(verse.verse_key),
        loading: state === "loading",
        error: null,
        onRetry: () => {},
        // Looks like the app's "Set ayah" button (same Button, same classes) but does nothing: the real control saves
        // through /api/circle/daily-ayah, and a preview must never change what a real circle studies today.
        selector: (
          <Button variant="outline" size="sm" className="max-sm:flex-1">
            Set ayah
          </Button>
        ),
      }}
      tafsir={{ data: TAFSIR, loading: false, load: () => {} }}
      actions={{
        like: (id) => setPosts(list.map((p) => (p.id === id ? { ...p, liked_by_me: !p.liked_by_me, like_count: p.like_count + (p.liked_by_me ? -1 : 1) } : p))),
        loadComments: () => {},
        addComment: async () => null,
        remove: async (id) => {
          await wait(300)
          setPosts(list.filter((p) => p.id !== id))
          return null
        },
        post: async (body, lens) => {
          await wait(400)
          setPosts([
            { id: `new-${list.length}`, room_id: "r1", user_id: ME, username: "Amina", body, tags: [lens], lens, verse_key: "1:2", created_at: new Date().toISOString(), like_count: 0, comment_count: 0, liked_by_me: false },
            ...list,
          ])
          return true
        },
        ask: async () => {
          await wait(600)
          // the raw shape the route used to return: a lone "**" left at the end of the answer, and "Sources:**" in front of
          // the sources. The screen must show neither mark.
          return {
            response:
              "## What the scholars say\n- **Al-hamd** is praise given out of love and honour, not only thanks for a favour.\n- Ibn Kathir notes that it opens the Quran because the servant begins with *recognition* before asking.\n\n> Praise be to Allah, Lord of the worlds (ٱلْحَمْدُ لِلَّهِ رَبِّ ٱلْعَـٰلَمِينَ)\n\n## Why this word\nThe definite article in الحمد makes the praise complete: every kind of praise belongs to Allah alone.\n\n**",
            sources: "Sources:** fetch_tafsir(en-ibn-kathir, 1:2); fetch_word_morphology(1:2)",
          }
        },
        bookmark: async () => "Ayah bookmarked",
        loadCollections: async () => [
          { id: "c1", name: "Gratitude", verse_count: 4, created_at: "2026-09-01" },
          { id: "c2", name: "Opening of the Quran", verse_count: 7, created_at: "2026-09-02" },
        ],
        saveToCollection: async () => undefined,
        // a note containing "fail" shows how a refusal reads in the dialog
        saveNote: async (body) => {
          await wait(300)
          return /fail/i.test(body) ? "That's a lot of notes at once. Wait a moment and try again." : undefined
        },
        refreshCircle: () => {},
        left: () => {},
      }}
    />
    </>
  )
}
