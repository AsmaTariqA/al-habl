export interface Room {
  id: string
  name: string
  description?: string
  member_count: number
  created_by: string
  created_at: string
  invite_code?: string
  /** From QF's `privacy` (or the deprecated `public` flag); undefined when the API did not say. */
  is_public?: boolean
  privacy?: "public" | "closed" | "private"
  /** the group's URL identifier (what an invite code is) */
  url?: string
  /** only returned to the room's admins: the secret behind the shareable invite link */
  private_token?: string
  is_owner?: boolean
  is_admin?: boolean
  is_member?: boolean
  request_status?: "none" | "pending"
}

export interface RoomMember {
  user_id: string
  username: string
  avatar?: string
  joined_at: string
  has_reflected_today: boolean
  /** roles from the QF members API */
  is_admin?: boolean
  is_owner?: boolean
}

export interface Post {
  id: string
  room_id: string
  user_id: string
  username: string
  avatar?: string
  body: string
  tags: string[]
  lens: string
  verse_key?: string
  /** ayahs the author added besides the day's ayah: references only, e.g. "2:255" */
  extra_refs?: string[]
  created_at: string
  like_count: number
  comment_count: number
  liked_by_me: boolean
}

export interface Comment {
  id: string
  post_id: string
  user_id: string
  username: string
  body: string
  created_at: string
}

export interface Verse {
  verse_key: string
  verse_number: number
  text_uthmani: string
  translations: Translation[]
  words: Word[]
  audio?: string
}

export interface Translation {
  id: number
  text: string
  resource_name: string
}

export interface Word {
  position: number
  text_uthmani: string
  translation: { text: string }
  transliteration: { text: string }
}

export interface Tafsir {
  verse_key: string
  text: string
  resource_name: string
}

export interface UserStreak {
  current_streak: number
  max_streak: number
  last_activity: string
}

export interface Chapter {
  id: number
  name_simple: string
  name_arabic?: string
  translated_name?: {
    language_name?: string
    name?: string
  }
  verses_count?: number
}

export interface AudioRecitation {
  verse_key: string
  url: string
  duration?: number
}

export interface Bookmark {
  id: string
  verse_key: string
  created_at: string
}

export interface VerseCollection {
  id: string
  name: string
  verse_count: number
  created_at: string
}

export interface Note {
  id: string
  verse_key: string
  body: string
  created_at: string
}

/** One Quran streak from the QF streaks API. */
export interface StreakRecord {
  id: string
  start_date: string
  end_date: string
  days: number
  status: string
}

/** What the user read on one day (QF activity day of type QURAN). */
export interface ActivityStat {
  date: string
  seconds: number
  pages: number
  verses: number
}

export interface ActivityDay {
  date: string
  active: boolean
}

/** Quran.Foundation reading-goal types we can show (create/edit supports time and pages). */
export type GoalType = "QURAN_TIME" | "QURAN_PAGES" | "QURAN_RANGE"

/**
 * A reading goal with today's progress, built from QF's "today's goal plan".
 * `target` and `read` are in `unit` (minutes, pages, or ayahs); `progress` is the share of today's target (0–1).
 */
export interface Goal {
  /** the reading goal id used by update / delete */
  id: string
  type: GoalType
  progress: number
  read: number
  target: number
  unit: "min" | "pages" | "ayahs"
  /** the ranges still to read today (QURAN_RANGE goals), e.g. "2:1-2:5" */
  ranges: string[]
}

export interface UserProfile {
  user_id: string
  username: string
  avatar?: string
  quran_account_tag?: string
  /** QF profile fields (users/profile) */
  first_name?: string
  last_name?: string
  full_name?: string
  /** the QF username, as opposed to `username` which is the best display name we have */
  handle?: string
  bio?: string
  country?: string
  email?: string
}

export interface DailyAyahPayload {
  date: string
  verse_key: string
  verse_number: number
  day_number: number
  lens: string
  verse: Verse
  chapter: Chapter | null
}
