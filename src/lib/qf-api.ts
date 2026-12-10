import type {
  ActivityStat,
  StreakRecord,
  AudioRecitation,
  Bookmark,
  Chapter,
  Comment,
  Goal,
  GoalType,
  Note,
  Post,
  Room,
  RoomMember,
  Tafsir,
  Translation,
  UserProfile,
  Verse,
  VerseCollection,
  Word,
} from "@/types/circle"
import type { Surah as LegacySurah } from "@/types/quran"
import { LENSES, NOTE_MAX_LENGTH, NOTE_MIN_LENGTH } from "@/lib/circle-constants"
import { publicConfig } from "@/lib/config"
import { markSessionExpired, SESSION_EXPIRED_HEADER } from "@/lib/session-expired"

const CONTENT_BASE = `${publicConfig.QF_API_URL}/content/api/v4`
// Replace this:

// With this:
const USER_BASE = typeof window === "undefined"
  ? `${publicConfig.QF_API_URL}/quran-reflect/v1`
  : `/api/qf`  // rooms, posts, comments, profile
const AUTH_BASE = typeof window === "undefined"
  ? `${publicConfig.QF_API_URL}/auth/v1`
  : `/api/qf-auth` // bookmarks, notes, streaks, goals, activity days
const CLIENT_ID = publicConfig.QF_CLIENT_ID

export interface QfApiError {
  status: number
  statusText: string
  message: string
  type?: string
  details?: string
}

interface QfFetchResult<T> {
  data: T | null
  error: QfApiError | null
}

interface PostAuthorFallback {
  userId?: string
  username?: string
  avatar?: string
}

function getAuthHeaders(accessToken?: string) {
  return {
    "Content-Type": "application/json",
    "Accept": "application/json",
    "x-client-id": CLIENT_ID,
    ...(accessToken ? { "x-auth-token": accessToken } : {}),
  }
}

function normalizeApiError(status: number, statusText: string, rawBody: string): QfApiError {
  let parsed: Record<string, unknown> | null = null
  if (rawBody) {
    try { parsed = JSON.parse(rawBody) as Record<string, unknown> } catch { parsed = null }
  }
  return {
    status,
    statusText,
    message: readString(parsed?.message, statusText || "QF API request failed"),
    type: readString(parsed?.type) || undefined,
    details: readString(parsed?.details) || undefined,
  }
}

/** Our proxy says the sign-in is over: ask the person to sign in again. */
function noticeSignedOut(response: Response) {
  if (response.headers.get(SESSION_EXPIRED_HEADER)) markSessionExpired()
}

async function safeFetchResult<T>(
  path: string,
  init?: RequestInit,
  accessToken?: string,
  includeAuth = true,
  baseUrl = USER_BASE,
): Promise<QfFetchResult<T>> {
  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        ...getAuthHeaders(includeAuth ? accessToken : undefined),
        ...(init?.headers ?? {}),
      },
    })
    if (!response.ok) {
      noticeSignedOut(response)
      const errorText = await response.text()
      const error = normalizeApiError(response.status, response.statusText, errorText)
      console.error(`QF API request failed for ${path}: ${response.status} ${response.statusText}${errorText ? ` - ${errorText}` : ""}`)
      return { data: null, error }
    }
    return { data: (await response.json()) as T, error: null }
  } catch (error) {
    console.error(`QF API request failed for ${path}:`, error)
    return { data: null, error: { status: 0, statusText: "Network Error", message: "The request could not be completed." } }
  }
}

async function safeFetch<T>(
  path: string,
  init?: RequestInit,
  accessToken?: string,
  includeAuth = true,
  baseUrl = USER_BASE,
) {
  const result = await safeFetchResult<T>(path, init, accessToken, includeAuth, baseUrl)
  return result.data
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null
}

/**
 * QF returns a picture as a plain string, or as an object of sizes (`avatarUrl` / `avatarUrls`: small, medium, large),
 * and under a few other names. Take the first usable https URL from any of them, preferring a mid-size image.
 */
function readAvatarUrl(...sources: Array<Record<string, unknown> | null | undefined>): string | undefined {
  const pick = (value: unknown): string => {
    if (typeof value === "string") return value.trim()
    const sizes = asRecord(value)
    if (!sizes) return ""
    for (const key of ["medium", "small", "large", "original", "url"]) {
      const found = readString(sizes[key]).trim()
      if (found) return found
    }
    return ""
  }
  for (const source of sources) {
    if (!source) continue
    for (const key of ["avatar", "avatarUrl", "avatarUrls", "photoUrl", "profilePicture", "picture", "image"]) {
      const url = pick(source[key])
      if (url) return url.startsWith("//") ? `https:${url}` : url
    }
  }
  return undefined
}

function asArray(value: unknown) {
  return Array.isArray(value) ? value : []
}

function readString(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback
}

function readNumber(value: unknown, fallback = 0) {
  return typeof value === "number" ? value : fallback
}

function readBoolean(value: unknown, fallback = false) {
  return typeof value === "boolean" ? value : fallback
}

function readTrimmedString(value: unknown) {
  return typeof value === "string" ? value.trim() : ""
}

function readIdentifier(...values: unknown[]) {
  for (const value of values) {
    const text = readTrimmedString(value)
    if (text) return text
    if (typeof value === "number" && Number.isFinite(value)) return String(value)
  }
  return ""
}

function combineNameParts(...values: unknown[]) {
  return values.map((value) => readTrimmedString(value)).filter(Boolean).join(" ")
}

function readDisplayName(
  candidates: unknown[],
  invalidIdentifiers: unknown[],
  fallback: string,
) {
  const blocked = new Set(
    invalidIdentifiers
      .map((value) => readIdentifier(value))
      .filter(Boolean),
  )

  for (const candidate of candidates) {
    const text = readTrimmedString(candidate)
    if (text && !blocked.has(text)) return text
  }

  return fallback
}

function getUserTimezone() {
  if (typeof window === "undefined") return "UTC"
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"
}

function pickPayload(source: unknown, keys: string[]) {
  const record = asRecord(source)
  if (!record) return null
  for (const key of keys) {
    if (key in record) return record[key]
  }
  return source
}

function normalizeTranslations(value: unknown): Translation[] {
  return asArray(value).map((entry) => {
    const record = asRecord(entry)
    const resource = asRecord(record?.resource_name) ?? asRecord(record?.resource)
    return {
      id: readNumber(record?.id),
      text: readString(record?.text),
      resource_name: readString(record?.resource_name) || readString(resource?.name) || readString(record?.name),
    }
  })
}

function normalizeWords(value: unknown): Word[] {
  // The QF API returns a trailing "end" marker in the words array for
  // every verse (char_type_name === "end", text is the verse numeral).
  // It is NOT a word of the ayah and must not be rendered in the
  // word-by-word grid — otherwise the grid shows stray glyphs and the
  // verse numeral where the last word should be.
  return asArray(value)
    .map((entry) => asRecord(entry))
    .filter((record): record is Record<string, unknown> =>
      Boolean(record) && record!.char_type_name === "word"
    )
    .map((record, index) => {
      const translation = asRecord(record.translation)
      const transliteration = asRecord(record.transliteration)
      // Prefer text_uthmani (real Arabic Unicode glyphs) when present.
      // Fall back to `text` only as a last resort — `text` on QF v4 can
      // be a private-use Quran-complex-font codepoint that renders as
      // tofu in standard Arabic fonts.
      const arabicText =
        readString(record.text_uthmani) || readString(record.text)
      return {
        position: readNumber(record.position, index + 1),
        text_uthmani: arabicText,
        translation: {
          text: readString(translation?.text) || readString(record.translation),
        },
        transliteration: {
          text: readString(transliteration?.text) || readString(record.transliteration),
        },
      }
    })
}

function normalizeVerse(source: unknown): Verse | null {
  const record = asRecord(pickPayload(source, ["verse", "data"]))
  if (!record) return null

  const rawTranslations = asArray(record.translations)
  const rawWords = asArray(record.words)

  // QF quirk: when words=true, translations come embedded in each word,
  // not as a top-level verse.translations array. Build a verse-level
  // translation from word translations when translations is empty.
  let translations: Translation[] = normalizeTranslations(rawTranslations)
  if (translations.length === 0 && rawWords.length > 0) {
    const wordTexts = rawWords.map((w) => {
      const r = asRecord(w)
      return asRecord(r?.translation)?.text ?? ""
    }).filter(Boolean)
    translations = [{
      id: 131,
      text: wordTexts.join(" "),
      resource_name: "Word-by-word (QF)",
    }]
  }

  return {
    verse_key: readString(record.verse_key),
    verse_number: readNumber(record.verse_number),
    text_uthmani: readString(record.text_uthmani),
    translations,
    words: normalizeWords(rawWords),
    audio: readString(record.audio),
  }
}

function normalizeTafsir(source: unknown, verseKey?: string): Tafsir | null {
  const record = asRecord(pickPayload(source, ["tafsir", "data"]))
  if (!record) return null
  // verse_key is stored as a key in the verses dict, e.g. { "1:1": {...} }
  const verses = asRecord(record.verses)
  const verseEntry = verses ? asRecord(verses[verseKey ?? ""]) : null
  return {
    verse_key: readString(verseEntry?.verse_key) || verseKey || "",
    text: readString(record.text),
    resource_name: readString(record.resource_name) || readString(asRecord(record.resource_name)?.name) || "Ibn Kathir",
  }
}

function normalizeChapter(source: unknown): Chapter | null {
  const record = asRecord(pickPayload(source, ["chapter", "data"]))
  if (!record) return null
  return {
    id: readNumber(record.id),
    name_simple: readString(record.name_simple) || readString(record.name),
    name_arabic: readString(record.name_arabic),
    translated_name: asRecord(record.translated_name) as Chapter["translated_name"],
    verses_count: readNumber(record.verses_count),
  }
}

function normalizeAudio(source: unknown, verseKey: string): AudioRecitation | null {
  const files = asArray(asRecord(source)?.audio_files)
  const fileRecord = asRecord(files[0])
  if (!fileRecord) return null
  const rawUrl = readString(fileRecord.url)
  return {
    verse_key: verseKey,
    url: rawUrl ? (rawUrl.startsWith("http") ? rawUrl : `https://verses.quran.foundation/${rawUrl}`) : "",
    duration: undefined,
  }
}

function normalizeRoom(source: unknown): Room | null {
  const record = asRecord(pickPayload(source, ["room", "data"]))
  if (!record) return null
  const rawPrivacy = readString(record.privacy)
  const privacy = rawPrivacy === "public" || rawPrivacy === "closed" || rawPrivacy === "private" ? rawPrivacy : undefined
  const requestStatus = readString(record.membershipRequestStatus)
  const url = readString(record.url) || undefined
  return {
    id: readString(record.id) || String(readNumber(record.id)),
    name: readString(record.name),
    description: readString(record.description) || undefined,
    member_count: readNumber(record.member_count) || readNumber(record.membersCount),
    created_by: readString(record.created_by) || readString(record.ownerId),
    created_at: readString(record.created_at) || readString(record.createdAt),
    invite_code: readString(record.invite_code) || readString(record.inviteCode) || url || readString(record.subdomain) || undefined,
    is_public: privacy ? privacy === "public" : typeof record.public === "boolean" ? record.public : typeof record.isPublic === "boolean" ? record.isPublic : undefined,
    privacy,
    url,
    private_token: readString(record.privateToken) || undefined,
    is_owner: typeof record.isOwner === "boolean" ? record.isOwner : undefined,
    is_admin: typeof record.isAdmin === "boolean" ? record.isAdmin : undefined,
    is_member: typeof record.isMember === "boolean" ? record.isMember : undefined,
    request_status: requestStatus === "pending" || requestStatus === "none" ? requestStatus : undefined,
  }
}

function normalizeRoomArray(source: unknown): Room[] {
  const payload = pickPayload(source, ["rooms", "data"])
  return asArray(payload).map((entry) => normalizeRoom(entry)).filter((entry): entry is Room => Boolean(entry))
}


function unwrapConnectionEdges(rows: unknown[]): unknown[] {
  if (!rows.length) return rows
  const first = asRecord(rows[0])
  if (first?.node !== undefined || rows.every((item) => asRecord(item)?.node !== undefined)) {
    return rows.map((item) => asRecord(item)?.node).filter(Boolean) as unknown[]
  }
  return rows
}

function flattenToMemberRows(candidate: unknown, depth = 0): unknown[] {
  if (candidate == null || depth > 6) return []
  if (Array.isArray(candidate)) return unwrapConnectionEdges(candidate)

  const record = asRecord(candidate)
  if (!record) return []

  const nextKeys = [
    record.members,
    record.data,
    record.edges,
    record.results,
    record.nodes,
    record.roomMembers,
  ]
  for (const next of nextKeys) {
    const inner = flattenToMemberRows(next, depth + 1)
    if (inner.length > 0) return inner
  }
  return []
}

function extractMemberRecords(source: unknown): unknown[] {
  const rows = flattenToMemberRows(source)
  return unwrapConnectionEdges(rows)
}

function normalizeMembers(source: unknown): RoomMember[] {
  return extractMemberRecords(source)
    .map((entry) => normalizeMember(entry))
    .filter((entry): entry is RoomMember => Boolean(entry))
}



function normalizeComments(source: unknown): Comment[] {
  const payload = pickPayload(source, ["comments", "data"])
  return asArray(payload).map((entry) => normalizeComment(entry)).filter((entry): entry is Comment => Boolean(entry))
}

function getLensFromTags(tags: string[]) {
  return tags.find((tag) => LENSES.includes(tag as (typeof LENSES)[number])) ?? "relevance"
}



/** QF notes name the ayah with a range, "2:255-2:255" (or "2:255-2:257"): the verse key is what comes before the dash. */
function verseKeyFromRange(range: unknown) {
  return typeof range === "string" ? (range.split("-")[0] ?? "").trim() : ""
}

function normalizeNote(entry: unknown): Note | null {
  const record = asRecord(entry)
  if (!record) return null
  const note: Note = {
    id: readIdentifier(record.id),
    verse_key: readString(record.verse_key) || verseKeyFromRange(asArray(record.ranges)[0]),
    body: readString(record.body),
    // QF answers in camelCase (createdAt); snake_case is kept for any older shape
    created_at: readString(record.createdAt) || readString(record.created_at),
  }
  return note.id || note.body ? note : null
}

function normalizeNotes(source: unknown): Note[] {
  const payload = pickPayload(source, ["notes", "data"])
  // the list is usually `data: [...]`, but may sit one level down as `data: { notes: [...] }`
  const list = Array.isArray(payload) ? payload : asArray(asRecord(payload)?.notes)
  return list.map(normalizeNote).filter((note): note is Note => note !== null)
}

function normalizeProfile(source: unknown): UserProfile | null {
  const record = asRecord(pickPayload(source, ["user", "profile", "data"]))
  if (!record) return null
  const userId = readIdentifier(record.user_id, record.id)
  return {
    user_id: userId,
    username: readDisplayName(
      [
        record.username,
        record.name,
        record.displayName,
        combineNameParts(record.firstName, record.lastName),
      ],
      [userId],
      "Member",
    ),
    avatar: readAvatarUrl(record),
    quran_account_tag: readString(record.quran_account_tag) || readString(record.email) || undefined,
    first_name: readString(record.firstName) || undefined,
    last_name: readString(record.lastName) || undefined,
    full_name: readString(record.fullName) || combineNameParts(record.firstName, record.lastName) || undefined,
    handle: readString(record.username) || undefined,
    bio: readString(record.bio) || undefined,
    country: readString(record.country) || undefined,
    email: readString(record.email) || undefined,
  }
}

/** One "today's plan" response -> a Goal, or null when the user has no goal of that type. */
function normalizeGoalPlan(source: unknown, type: GoalType): Goal | null {
  const plan = asRecord(pickPayload(source, ["data"]))
  if (!plan || plan.hasGoal !== true) return null
  const id = readString(plan.goalId)
  if (!id) return null
  const round = (n: number) => Math.round(n * 10) / 10
  const ranges = asArray(plan.dailyTargetRanges).filter((r): r is string => typeof r === "string")
  const progress = Math.max(0, readNumber(plan.progress))
  if (type === "QURAN_TIME") {
    return { id, type, progress, unit: "min", target: Math.round(readNumber(plan.dailyTargetSeconds) / 60), read: Math.floor(readNumber(plan.secondsRead) / 60), ranges }
  }
  if (type === "QURAN_PAGES") {
    return { id, type, progress, unit: "pages", target: round(readNumber(plan.dailyTargetPages)), read: round(readNumber(plan.pagesRead)), ranges }
  }
  return { id, type, progress, unit: "ayahs", target: ranges.length, read: readNumber(plan.versesRead), ranges }
}

export function generateRoomUrl(name: string) {
  return `${name.toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40)}-${Date.now().toString(36)}`
}

// ─── ROOMS (USER_BASE) ────────────────────────────────────────────────────────

export type RoomPrivacy = "public" | "closed" | "private"

// POST /v1/rooms/groups. `privacy` replaces the deprecated `public` flag; name <= 50, description <= 200, url <= 50.
export async function createRoomResult(accessToken: string, name: string, description = "", url = generateRoomUrl(name), privacy: RoomPrivacy = "public") {
  const result = await safeFetchResult<unknown>("/rooms/groups", { method: "POST", body: JSON.stringify({ name: name.slice(0, 50), description: description.slice(0, 200), url: url.slice(0, 50), privacy }) }, accessToken)
  return { room: normalizeRoom(asRecord(result.data)?.data ?? result.data), error: result.error }
}

export async function createRoom(accessToken: string, name: string, description = "", url = generateRoomUrl(name), privacy: RoomPrivacy = "public") {
  const result = await createRoomResult(accessToken, name, description, url, privacy)
  return result.room
}

export async function getRoom(accessToken: string, roomId: string) {
  const data = await safeFetch<unknown>(`/rooms/${roomId}`, {}, accessToken)
  return normalizeRoom(data)
}

// GET /v1/rooms/:id/members (paginated, 10 by default: ask for a whole circle at once)
export async function getRoomMembers(accessToken: string, roomId: string) {
  const data = await safeFetch<unknown>(`/rooms/${roomId}/members?limit=100&page=1`, {}, accessToken)
  return normalizeMembers(data)
}

export async function joinRoom(accessToken: string, roomId: string) {
  const data = await safeFetch<unknown>(
    `/rooms/${roomId}/join`,
    { method: "POST" },
    accessToken,
  )
  // API returns { joined: boolean }
  const record = asRecord(data)
  return record?.joined === true || Boolean(data)
}

export async function getPublicCircles(accessToken: string, query = "quran") {
  const data = await safeFetch<unknown>(
    `/rooms/search?query=${encodeURIComponent(query)}&limit=20`,
    undefined,
    accessToken,
  )
  return normalizeRoomArray(data)
}
export type InviteAccept = { roomId: string; isNewMember: boolean }

// GET /v1/rooms/group/:url/accept/:token (the shareable private-circle link)
export async function acceptInviteByToken(accessToken: string, url: string, token: string): Promise<{ accepted: InviteAccept | null; error: QfApiError | null }> {
  const result = await safeFetchResult<unknown>(`/rooms/group/${encodeURIComponent(url)}/accept/${encodeURIComponent(token)}`, { method: "GET" }, accessToken)
  const record = asRecord(asRecord(result.data)?.data) ?? asRecord(result.data)
  const roomId = readIdentifier(record?.roomId)
  return { accepted: roomId ? { roomId, isNewMember: record?.isNewMember === true } : null, error: result.error }
}

// GET /v1/rooms/:id/accept-invite?token= (the link QF e-mails for a direct invite)
export async function acceptInviteById(accessToken: string, roomId: string, token: string) {
  const result = await safeFetchResult<unknown>(`/rooms/${encodeURIComponent(roomId)}/accept-invite?token=${encodeURIComponent(token)}`, { method: "GET" }, accessToken)
  return { accepted: result.error === null, error: result.error }
}

// POST /v1/rooms/:groupId/join-request (Closed groups: an admin approves)
export async function requestToJoinRoom(accessToken: string, roomId: string) {
  const result = await safeFetchResult<unknown>(`/rooms/${encodeURIComponent(roomId)}/join-request`, { method: "POST" }, accessToken)
  return { requested: result.error === null, error: result.error }
}

// POST /v1/rooms/:id/invite (admins only): QF e-mails each person an invite link
export async function inviteToRoomByEmail(accessToken: string, roomId: string, emails: string[]) {
  const result = await safeFetchResult<unknown>(`/rooms/${encodeURIComponent(roomId)}/invite`, { method: "POST", body: JSON.stringify({ userIds: [], emails }) }, accessToken)
  return { invited: result.error === null, error: result.error }
}
export async function leaveRoom(accessToken: string, roomId: string) {
  const result = await safeFetchResult<unknown>(`/rooms/${roomId}/leave`, { method: "POST" }, accessToken)
  return result.error === null
}

// ─── CIRCLE ADMINISTRATION (rooms API) ────────────────────────────────────────
// https://api-docs.quran.foundation/docs/user_related_apis_versioned/1.0.0/rooms/
// Quran.Foundation has no "delete room" endpoint; admins can edit, manage members and requests, and owners stay.

export type RoomResult = { ok: true } | { ok: false; status: number; message: string }

function roomFailure(error: QfApiError | null, fallback: string): RoomResult {
  const status = error?.status ?? 0
  if (status === 401) return { ok: false, status, message: "Your session has expired. Please sign in again." }
  if (status === 403) return { ok: false, status, message: "Only the circle's admins can do that." }
  if (status === 409) return { ok: false, status, message: "That address is already taken. Choose another one." }
  if (status === 400 || status === 422) return { ok: false, status, message: error?.message && error.message !== error.statusText ? error.message : fallback }
  return { ok: false, status, message: fallback }
}

export type RoomEdit = { name?: string; description?: string; privacy?: RoomPrivacy; country?: string | null }

// PATCH /v1/rooms/groups: name <= 50, description <= 200, privacy public | closed | private
export async function updateRoom(accessToken: string, roomId: string, edit: RoomEdit): Promise<RoomResult> {
  const body: Record<string, unknown> = { id: Number(roomId) }
  if (edit.name !== undefined) body.name = edit.name.trim().slice(0, 50)
  if (edit.description !== undefined) body.description = edit.description.trim().slice(0, 200)
  if (edit.privacy !== undefined) body.privacy = edit.privacy
  if (edit.country !== undefined) body.country = edit.country
  const result = await safeFetchResult<unknown>("/rooms/groups", { method: "PATCH", body: JSON.stringify(body) }, accessToken)
  return result.error ? roomFailure(result.error, "We couldn't save those changes. Please try again.") : { ok: true }
}

// POST /v1/rooms/admins-access
export async function setRoomAdmin(accessToken: string, roomId: string, userId: string, admin: boolean): Promise<RoomResult> {
  const result = await safeFetchResult<unknown>("/rooms/admins-access", { method: "POST", body: JSON.stringify({ roomId: Number(roomId), userId, admin }) }, accessToken)
  return result.error ? roomFailure(result.error, "We couldn't change that role. Please try again.") : { ok: true }
}

// DELETE /v1/rooms/:id/members/:userId (admins remove others; anyone can remove themselves)
export async function removeRoomMember(accessToken: string, roomId: string, userId: string): Promise<RoomResult> {
  const result = await safeFetchResult<unknown>(`/rooms/${encodeURIComponent(roomId)}/members/${encodeURIComponent(userId)}`, { method: "DELETE" }, accessToken)
  return result.error ? roomFailure(result.error, "We couldn't remove that member. Please try again.") : { ok: true }
}

// GET /v1/rooms/:groupId/join-requests (Closed groups)
export async function getJoinRequests(accessToken: string, roomId: string) {
  const data = await safeFetch<unknown>(`/rooms/${encodeURIComponent(roomId)}/join-requests?limit=50&page=1`, {}, accessToken)
  return normalizeMembers({ data: asRecord(data)?.data ?? [] })
}

// POST /v1/rooms/:groupId/join-requests/:userId/approve
export async function approveJoinRequest(accessToken: string, roomId: string, userId: string): Promise<RoomResult> {
  const result = await safeFetchResult<unknown>(`/rooms/${encodeURIComponent(roomId)}/join-requests/${encodeURIComponent(userId)}/approve`, { method: "POST" }, accessToken)
  return result.error ? roomFailure(result.error, "We couldn't approve that request. Please try again.") : { ok: true }
}

// DELETE /v1/rooms/:groupId/join-requests/:userId (reject)
export async function rejectJoinRequest(accessToken: string, roomId: string, userId: string): Promise<RoomResult> {
  const result = await safeFetchResult<unknown>(`/rooms/${encodeURIComponent(roomId)}/join-requests/${encodeURIComponent(userId)}`, { method: "DELETE" }, accessToken)
  return result.error ? roomFailure(result.error, "We couldn't decline that request. Please try again.") : { ok: true }
}

export async function inviteToRoom(accessToken: string, roomId: string, userId: string) {
  const result = await safeFetchResult<unknown>(`/rooms/${roomId}/invite`, { method: "POST", body: JSON.stringify({ userIds: [userId] }) }, accessToken)
  return result.error === null
}

export async function getUserRooms(accessToken: string, limit = 5) {
  const data = await safeFetch<unknown>(`/users/my-rooms?limit=${limit}`, {}, accessToken)
  return normalizeRoomArray(data)
}

export async function getUserRoomsResult(accessToken: string, limit = 5) {
  const result = await safeFetchResult<unknown>(`/users/my-rooms?limit=${limit}`, {}, accessToken)
  return { rooms: normalizeRoomArray(result.data), error: result.error }
}

export async function searchRooms(accessToken: string, query: string) {
  const data = await safeFetch<unknown>(`/rooms/search?query=${encodeURIComponent(query)}`, undefined, accessToken)
  return normalizeRoomArray(data)
}

// GET /v1/rooms/group/:url (room profile: privacy, membership state, and the invite token for admins)
export async function getRoomByUrl(accessToken: string, url: string) {
  const data = await safeFetch<unknown>(`/rooms/group/${encodeURIComponent(url.trim().toLowerCase())}`, undefined, accessToken)
  return normalizeRoom(data)
}

export async function getRoomByInviteCode(accessToken: string, inviteCode: string) {
  // First try searching by name (invite code might match room name)
  const rooms = await searchRooms(accessToken, inviteCode.trim())
  const exactMatch = rooms?.find(
    (room) => room.invite_code?.toLowerCase() === inviteCode.trim().toLowerCase(),
  )
  if (exactMatch) return exactMatch

  // Fallback: try looking up by URL (invite code might be the room's url/subdomain field)
  return await getRoomByUrl(accessToken, inviteCode)
}

export async function getRoomPosts(accessToken: string, roomId: string) {
  let timedOut = false
  const timeout = setTimeout(() => { timedOut = true }, 20_000)

  try {
    const data = await safeFetch<unknown>(`/rooms/${roomId}/posts`, {}, accessToken)
    clearTimeout(timeout)

    if (data == null) return []

    return normalizePosts(data)
  } catch (err: unknown) {
    clearTimeout(timeout)

    if (timedOut) {
      console.warn(`[getRoomPosts] Timed out for room ${roomId}`)
      throw new Error(`Request timed out for room ${roomId}`)
    }

    console.warn(`[getRoomPosts] Failed for room ${roomId}:`, err)
    throw err
  }
}

const ROOM_POST_ONLY_MEMBERS = 2

export async function createPost(
  accessToken: string,
  body: string,
  roomId: string | number,
  verseKey: string,
  lens: string,
  authorFallback?: PostAuthorFallback,
  /** other ayahs the author wants to point to (references only), e.g. ["2:255"] */
  extraRefs: string[] = [],
  /**
   * Private and closed circles: keep the post inside the room. QF's room post statuses are, in docs order,
   * as_room (0), publicly (1) and only_members (2); 0 was observed to surface posts on the public Quran Reflect feed.
   */
  membersOnly = false,
) {
  const [chapterId, verseFrom] = verseKey.split(":").map(Number)
  const extra = extraRefs
    .filter((ref) => ref !== verseKey)
    .map((ref) => ref.split(":").map(Number))
    .filter(([chapter, verse]) => Number.isInteger(chapter) && Number.isInteger(verse) && chapter > 0 && verse > 0)
    .map(([chapter, verse]) => ({ chapterId: chapter, from: verse, to: verse }))
  const payload = {
    post: {
      body,
      roomId: Number(roomId),
      roomPostStatus: membersOnly ? ROOM_POST_ONLY_MEMBERS : 0,
      draft: false,
      references: [{ chapterId, from: verseFrom, to: verseFrom }, ...extra],
      tags: [lens],
      mentions: [],
      postAsAuthorId: "",
      publishedAt: new Date().toISOString()
    },
  }

  const result = await safeFetchResult<unknown>("/posts", { method: "POST", body: JSON.stringify(payload) }, accessToken)

  if (result.error) {
    return null
  }

  return normalizePost(
    pickPayload(result.data, ["post", "data"]) ?? result.data,
    authorFallback,
  )
}

export async function likePost(accessToken: string, postId: string) {
  return Boolean(await safeFetch<unknown>(`/posts/${postId}/toggle-like`, { method: "POST" }, accessToken))
}

export async function getComments(accessToken: string, postId: string) {
  const data = await safeFetch<unknown>(`/posts/${postId}/comments`, {}, accessToken)
  return normalizeComments(data)
}

export async function createComment(accessToken: string, postId: string, body: string) {
  const data = await safeFetch<unknown>(`/comments`, { method: "POST", body: JSON.stringify({ comment: { postId: String(postId), body } }) }, accessToken)
  return normalizeComment(pickPayload(data, ["comment", "data"]) ?? data)
}

// ─── AUTH/PERSONAL DATA (AUTH_BASE) ──────────────────────────────────────────



// ─── STREAKS & ACTIVITY (auth API) ────────────────────────────────────────────
// Streaks: https://api-docs.quran.foundation/docs/user_related_apis_versioned/streaks/
// Activity days: https://api-docs.quran.foundation/docs/user_related_apis_versioned/activity-days/

/** YYYY-MM-DD in the user's own timezone (the API computes days in the x-timezone we send). */
export function localDateKey(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export type StreakOverview = { current: number; longest: number; history: StreakRecord[] }

function toStreakRecord(entry: unknown): StreakRecord | null {
  const record = asRecord(entry)
  if (!record) return null
  return {
    id: readString(record.id),
    start_date: readString(record.startDate).slice(0, 10),
    end_date: readString(record.endDate).slice(0, 10),
    days: readNumber(record.days),
    status: readString(record.status),
  }
}

/** GET /v1/streaks (current, longest, recent history) and /v1/streaks/current-streak-days. */
export async function getStreakOverview(accessToken: string): Promise<StreakOverview> {
  const headers = { "x-timezone": getUserTimezone() }
  const get = (path: string) => safeFetch<unknown>(path, { headers }, accessToken, true, AUTH_BASE)
  const [currentData, activeData, longestData, historyData] = await Promise.all([
    get("/streaks/current-streak-days?type=QURAN"),
    get("/streaks?type=QURAN&status=ACTIVE&first=1"),
    get("/streaks?type=QURAN&orderBy=days&sortOrder=desc&first=1"),
    get("/streaks?type=QURAN&first=10"),
  ])
  const list = (source: unknown) => asArray(asRecord(source)?.data).map(toStreakRecord).filter((r): r is StreakRecord => r !== null)
  const active = list(activeData)[0]
  const longest = list(longestData)[0]
  const history = list(historyData)

  // current-streak-days answers with { data: ... }: a number, or an object holding the day count
  const raw = asRecord(currentData)?.data
  const rawRecord = asRecord(raw)
  const fromEndpoint =
    typeof raw === "number"
      ? raw
      : readNumber(rawRecord?.days, readNumber(rawRecord?.currentStreakDays, readNumber(rawRecord?.streak, -1)))
  const current = fromEndpoint >= 0 ? fromEndpoint : active?.days ?? 0
  return { current, longest: Math.max(longest?.days ?? 0, current), history }
}

/**
 * GET /v1/activity-days for the last `days` days (type QURAN): what was read each day. A page holds at most
 * 20 items, so the window is split into 20-day slices that are requested in parallel.
 */
export async function getActivityStats(accessToken: string, days = 84): Promise<ActivityStat[]> {
  const headers = { "x-timezone": getUserTimezone() }
  const today = new Date()
  const slices = Array.from({ length: Math.ceil(days / 20) }, (_, i) => {
    const to = new Date(today)
    to.setDate(today.getDate() - i * 20)
    const from = new Date(to)
    from.setDate(to.getDate() - Math.min(19, days - 1 - i * 20))
    return { from: localDateKey(from), to: localDateKey(to) }
  })
  const pages = await Promise.all(
    slices.map(({ from, to }) =>
      safeFetch<unknown>(
        `/activity-days?${new URLSearchParams({ from, to, type: "QURAN", dateOrderBy: "asc", first: "20" }).toString()}`,
        { headers },
        accessToken, true, AUTH_BASE,
      ),
    ),
  )
  const byDate = new Map<string, ActivityStat>()
  for (const page of pages) {
    for (const entry of asArray(asRecord(page)?.data)) {
      const r = asRecord(entry)
      const date = readString(r?.date).slice(0, 10)
      if (!r || !date) continue
      const stat = byDate.get(date) ?? { date, seconds: 0, pages: 0, verses: 0 }
      stat.seconds += readNumber(r.secondsRead)
      stat.pages += readNumber(r.pagesRead)
      stat.verses += readNumber(r.versesRead)
      byDate.set(date, stat)
    }
  }
  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date))
}

export async function logActivityDay(
  accessToken: string,
  date: string,
  verseKey: string,
  seconds = 1,
) {
  const range = `${verseKey}-${verseKey}`
  // POST /v1/activity-days on the auth API (the same service the streaks and the reading calendar are read from)
  const payload = {
    date,
    type: "QURAN",
    mushafId: 1,
    seconds: Math.max(seconds, 1),
    ranges: [range],
  }

  const result = await safeFetchResult<unknown>(
    "/activity-days",
    {
      method: "POST",
      body: JSON.stringify(payload),
      headers: { "x-timezone": getUserTimezone() },
    },
    accessToken,
    true,
    AUTH_BASE,
  )
  return !result.error
}


// Reading goals (user-related API, "Goals"): https://api-docs.quran.foundation/docs/user_related_apis_versioned/goals/
// A user has ONE Quran goal. QURAN_TIME amounts are seconds, QURAN_PAGES amounts are pages. Omitting `duration` makes it a daily goal.
const GOAL_MUSHAF_ID = 1
const goalHeaders = () => ({ "x-timezone": getUserTimezone() })

export type GoalInput = { type: "QURAN_TIME" | "QURAN_PAGES"; amount: number; duration?: number }
export type GoalResult = { ok: true } | { ok: false; message: string; status: number }

function goalFailure(error: QfApiError | null, fallback: string): GoalResult {
  const status = error?.status ?? 0
  if (status === 409) return { ok: false, status, message: "You already have a Quran goal. Edit it instead of adding another." }
  if (status === 400 || status === 422) return { ok: false, status, message: error?.message && error.message !== error.statusText ? error.message : "Quran.Foundation didn't accept that goal. Check the amount and try again." }
  if (status === 401 || status === 403) return { ok: false, status, message: "Your session has expired. Please sign in again." }
  return { ok: false, status, message: fallback }
}

function goalBody(input: GoalInput) {
  return JSON.stringify({
    type: input.type,
    amount: input.amount,
    category: "QURAN",
    ...(input.duration ? { duration: input.duration } : {}),
  })
}

/** POST /v1/goals */
export async function createGoal(accessToken: string, input: GoalInput): Promise<GoalResult> {
  const result = await safeFetchResult<unknown>(
    `/goals?mushafId=${GOAL_MUSHAF_ID}`,
    { method: "POST", body: goalBody(input), headers: goalHeaders() },
    accessToken, true, AUTH_BASE,
  )
  return result.error ? goalFailure(result.error, "We couldn't save that goal. Please try again.") : { ok: true }
}

/** PUT /v1/goals/:id */
export async function updateGoal(accessToken: string, goalId: string, input: GoalInput): Promise<GoalResult> {
  const result = await safeFetchResult<unknown>(
    `/goals/${encodeURIComponent(goalId)}?mushafId=${GOAL_MUSHAF_ID}`,
    { method: "PUT", body: goalBody(input), headers: goalHeaders() },
    accessToken, true, AUTH_BASE,
  )
  return result.error ? goalFailure(result.error, "We couldn't update that goal. Please try again.") : { ok: true }
}

/** DELETE /v1/goals/:id?category=QURAN */
export async function deleteGoal(accessToken: string, goalId: string): Promise<GoalResult> {
  const result = await safeFetchResult<unknown>(
    `/goals/${encodeURIComponent(goalId)}?category=QURAN`,
    { method: "DELETE", headers: goalHeaders() },
    accessToken, true, AUTH_BASE,
  )
  return result.error ? goalFailure(result.error, "We couldn't remove that goal. Please try again.") : { ok: true }
}

/** GET /v1/goals/estimate: up to a week of the minimum daily amount needed to meet the goal. */
export async function getGoalEstimate(accessToken: string, input: GoalInput): Promise<Array<{ date: string; amount: string }>> {
  const query = new URLSearchParams({ type: input.type, amount: String(input.amount), mushafId: String(GOAL_MUSHAF_ID) })
  if (input.duration) query.set("duration", String(input.duration))
  const data = await safeFetch<unknown>(`/goals/estimate?${query.toString()}`, { headers: goalHeaders() }, accessToken, true, AUTH_BASE)
  const week = asArray(asRecord(asRecord(data)?.data)?.week)
  return week
    .map((entry) => ({ date: readString(asRecord(entry)?.date), amount: readString(asRecord(entry)?.amount) }))
    .filter((d) => d.date && d.amount)
}

export async function bookmarkVerse(accessToken: string, verseKey: string) {
  const [chapter, verse] = verseKey.split(":").map(Number)
  const data = await safeFetch<unknown>(
    "/bookmarks",
    { method: "POST", body: JSON.stringify({ key: chapter, type: "ayah", verseNumber: verse, mushaf: 1 }) },
    accessToken, true, AUTH_BASE,
  )
  return Boolean(data)
}

export async function getBookmarks(accessToken: string) {
  const data = await safeFetch<unknown>("/bookmarks?first=20&mushafId=1", {}, accessToken, true, AUTH_BASE)
  return normalizeBookmarks(data)
}

export async function getCollections(accessToken: string) {
  const data = await safeFetch<unknown>("/collections?first=20", {}, accessToken, true, AUTH_BASE)
  return normalizeCollections(data)
}

export async function createCollection(accessToken: string, name: string) {
  const data = await safeFetch<unknown>("/collections", { method: "POST", body: JSON.stringify({ name }) }, accessToken, true, AUTH_BASE)
  return normalizeCollections({ collections: [pickPayload(data, ["collection", "data"]) ?? data] })[0] ?? null
}

export async function addToCollection(accessToken: string, collectionId: string, verseKey: string) {
  const [chapter, verse] = verseKey.split(":").map(Number)
  const data = await safeFetch<unknown>(
    `/collections/${collectionId}/bookmarks`,
    { method: "POST", body: JSON.stringify({ key: chapter, type: "ayah", verseNumber: verse, mushaf: 1 }) },
    accessToken, true, AUTH_BASE,
  )
  return Boolean(data)
}

// POST /v1/notes: the body must be 6–10,000 characters (else 422 MIN_LENGTH / MAX_LENGTH) and a range reads "2:255-2:255".
// A 200 whose data says `error: true` is a partial save (the note is kept, only the optional post to Quran Reflect failed),
// and we never ask for that post, so any 2xx counts as saved.
export type NoteResult = { ok: true } | { ok: false; status: number; message: string }

const noteTooShort = () => `A note needs at least ${NOTE_MIN_LENGTH} characters.`
const noteTooLong = () => `A note can have at most ${NOTE_MAX_LENGTH.toLocaleString("en-US")} characters.`

function noteFailure(error: QfApiError): NoteResult {
  const status = error.status
  const detail = [error.message, error.type, error.details].filter(Boolean).join(" ").toLowerCase()
  if (status === 401) return { ok: false, status, message: "Your session has expired. Please sign in again." }
  if (status === 403) return { ok: false, status, message: "Quran.Foundation didn't allow that. Sign out and back in, then try again." }
  if (status === 429) return { ok: false, status, message: "That's a lot of notes at once. Wait a moment and try again." }
  if (status === 400 || status === 422) {
    if (/at least|min[_ ]?length|\bminimum\b/.test(detail)) return { ok: false, status, message: noteTooShort() }
    if (/at most|max[_ ]?length|\bmaximum\b|too long|exceed/.test(detail)) return { ok: false, status, message: noteTooLong() }
    return { ok: false, status, message: "Quran.Foundation didn't accept that note. Check what you wrote and try again." }
  }
  if (status === 0) return { ok: false, status, message: "We couldn't reach Quran.Foundation. Check your connection and try again." }
  return { ok: false, status, message: "Notes are unavailable right now. Please try again in a moment." }
}

export async function createNote(accessToken: string, verseKey: string, body: string): Promise<NoteResult> {
  const text = body.trim()
  // checked here too, so a short note is explained at once instead of costing a round trip to a 422
  if (text.length < NOTE_MIN_LENGTH) return { ok: false, status: 422, message: noteTooShort() }
  if (text.length > NOTE_MAX_LENGTH) return { ok: false, status: 422, message: noteTooLong() }
  const result = await safeFetchResult<unknown>(
    "/notes",
    { method: "POST", body: JSON.stringify({ body: text, saveToQR: false, ranges: [`${verseKey}-${verseKey}`] }) },
    accessToken, true, AUTH_BASE,
  )
  return result.error ? noteFailure(result.error) : { ok: true }
}

export async function getNotes(accessToken: string) {
  const data = await safeFetch<unknown>("/notes?limit=20", {}, accessToken, true, AUTH_BASE)
  return normalizeNotes(data)
}

export async function logReadingSession(accessToken: string, verseKey: string, duration: number) {
  const data = await safeFetch<unknown>("/reading-sessions", { method: "POST", body: JSON.stringify({ verse_key: verseKey, duration }) }, accessToken, true, AUTH_BASE)
  return Boolean(data)
}

// ─── CONTENT (via Next.js API routes — server-side token) ────────────────────

export async function fetchRandomVerse() {
  const data = await safeFetch<unknown>("/verses/random?translations=131", undefined, undefined, false, CONTENT_BASE)
  return normalizeVerse(data)
}

export async function fetchVerseByKey(verseKey: string) {
  try {
    const res = await fetch(`/api/content/verse?verseKey=${encodeURIComponent(verseKey)}`)
    if (!res.ok) return null
    const data = await res.json()
    return normalizeVerse(data.verse)
  } catch { return null }
}

export async function fetchAudio(verseKey: string) {
  try {
    const res = await fetch(`/api/content/verse?verseKey=${encodeURIComponent(verseKey)}`)
    if (res.status >= 500 || res.status === 504 || res.status === 503 || res.status === 502) {
      // Server error — throw so fetchWithRetry retries
      throw new Error(`Server error: ${res.status}`)
    }
    if (!res.ok) return null
    const data = await res.json()
    return normalizeAudio(data.audio, verseKey)
  } catch (err) {
    // Network errors also throw and trigger retry via fetchWithRetry
    console.warn("[fetchAudio]", err)
    return null
  }
}

export async function fetchTafsir(verseKey: string, tafsirId = 169) {
  try {
    const res = await fetch(`/api/content/tafsir?verseKey=${encodeURIComponent(verseKey)}&tafsirId=${tafsirId}`)
    if (!res.ok) return null
    const data = await res.json()
    return normalizeTafsir(data.tafsir, verseKey)
  } catch { return null }
}

export async function fetchChapter(chapterNumber: number) {
  try {
    const res = await fetch(`/api/content/chapters`)
    if (!res.ok) return null
    const data = await res.json()
    const chapters = asArray(data.chapters ?? pickPayload(data, ["chapters", "data"]))
    const chapter = chapters.find((c) => readNumber(asRecord(c)?.id) === chapterNumber)
    return normalizeChapter(chapter ? { chapter } : null)
  } catch { return null }
}

export async function getAllSurahs(): Promise<LegacySurah[]> {
  try {
    const res = await fetch(`/api/content/chapters`)
    if (!res.ok) return []
    const data = await res.json()
    const payload = asArray(data.chapters ?? pickPayload(data, ["chapters", "data"]))
    return payload.map((entry) => {
      const record = asRecord(entry)
      if (!record) return null
      return {
        id: readNumber(record.id),
        number: readNumber(record.id),
        name: readString(record.name_simple) || readString(record.name_complex) || readString(record.name),
        nameArabic: readString(record.name_arabic),
        revelationType: (readString(record.revelation_place) === "madinah" ? "Medinan" : "Meccan") as LegacySurah["revelationType"],
        numberOfAyahs: readNumber(record.verses_count),
      }
    }).filter((s): s is LegacySurah => s !== null && s.id > 0)
  } catch { return [] }
}


export type DeletePostResult = { ok: true } | { ok: false; status: number }

/**
 * DELETE /v1/posts/:id: the author removes their post (QF also lets its admins). QF answers 200 `{ success: true }`,
 * 401 not signed in, 403 not allowed, 404 no such post. A post that is already gone counts as deleted.
 */
export async function deletePost(accessToken: string, postId: string): Promise<DeletePostResult> {
  try {
    const response = await fetch(`${USER_BASE}/posts/${encodeURIComponent(postId)}`, {
      method: "DELETE",
      headers: getAuthHeaders(accessToken),
    })
    if (response.ok || response.status === 404) return { ok: true }
    noticeSignedOut(response)
    console.error(`QF API request failed for /posts/${postId}: ${response.status} ${response.statusText}`)
    return { ok: false, status: response.status }
  } catch (error) {
    console.error(`QF API request failed for /posts/${postId}:`, error)
    return { ok: false, status: 0 }
  }
}

// GET /v1/users/profile (qdc=true adds the connected Quran.com email and photo)
export async function getUserProfile(accessToken: string) {
  const result = await safeFetchResult<unknown>("/users/profile?qdc=true", {}, accessToken, true, USER_BASE)
  if (result.error?.status === 404 || result.error?.status === 0) return null
  return normalizeProfile(result.data)
}

export type ProfileUpdate = { firstName: string; lastName: string; bio: string; country: string; removeAvatar?: boolean }

/** PUT /v1/users/profile: name, bio, country and photo. Returns the updated profile. */
export async function updateUserProfile(accessToken: string, update: ProfileUpdate) {
  const firstName = update.firstName.trim()
  const lastName = update.lastName.trim()
  const result = await safeFetchResult<unknown>(
    "/users/profile",
    {
      method: "PUT",
      body: JSON.stringify({
        user: {
          firstName,
          lastName,
          fullName: [firstName, lastName].filter(Boolean).join(" "),
          bio: update.bio.trim(),
          country: update.country.trim(),
          ...(update.removeAvatar ? { removeAvatar: true } : {}),
        },
      }),
    },
    accessToken, true, USER_BASE,
  )
  return { profile: normalizeProfile(result.data), error: result.error }
}

/** GET /v1/goals/get-todays-plan, once per goal type; only the types the user actually has a goal for are returned. */
export async function getGoals(accessToken: string): Promise<Goal[]> {
  const types: GoalType[] = ["QURAN_TIME", "QURAN_PAGES", "QURAN_RANGE"]
  const plans = await Promise.all(
    types.map(async (type) => {
      const data = await safeFetch<unknown>(
        `/goals/get-todays-plan?type=${type}&mushafId=${GOAL_MUSHAF_ID}`,
        { method: "GET", headers: goalHeaders() },
        accessToken, true, AUTH_BASE,
      )
      return normalizeGoalPlan(data, type)
    }),
  )
  return plans.filter((g): g is Goal => g !== null)
}

function normalizePost(source: unknown, fallbackAuthor?: PostAuthorFallback): Post | null {
  const record = asRecord(source)
  if (!record) return null
  const tags = asArray(record.tags).map((tag) => {
    // QF returns tags as objects { id, name, language } or as strings
    const r = asRecord(tag)
    return r ? readString(r.name) : readString(tag)
  }).filter(Boolean)
  const references = asArray(record.references)
  const firstReference = asRecord(references[0])
  const chapterId = readNumber(firstReference?.chapterId)
  const verseFrom = readNumber(firstReference?.from)
  const verseKeyTag = tags.find((tag) => /^\d+:\d+$/.test(tag)) || (chapterId && verseFrom ? `${chapterId}:${verseFrom}` : undefined)
  // every reference after the first is an ayah the author added
  const extraRefs: string[] = []
  for (const entry of references.slice(1)) {
    const ref = asRecord(entry)
    const chapter = readNumber(ref?.chapterId)
    const from = readNumber(ref?.from)
    const to = readNumber(ref?.to, from)
    if (!chapter || !from) continue
    extraRefs.push(to > from ? `${chapter}:${from}-${to}` : `${chapter}:${from}`)
  }

  // QF returns author as nested object
  const author = asRecord(record.author)
  const userId = readIdentifier(
    record.user_id,
    record.authorId,
    record.userId,
    author?.user_id,
    author?.id,
    fallbackAuthor?.userId,
    record.id,
  )
  const username = readDisplayName(
    [
      record.username,
      record.name,
      author?.username,
      author?.displayName,
      combineNameParts(author?.firstName, author?.lastName),
      fallbackAuthor?.username,
    ],
    [userId],
    fallbackAuthor?.username ?? "Anonymous",
  )

  const avatar = readAvatarUrl(record, author) || fallbackAuthor?.avatar || undefined

  return {
    id: readIdentifier(record.id),
    room_id: readIdentifier(record.room_id, record.roomId),
    user_id: userId,
    username,
    avatar,
    body: readString(record.body),
    tags,
    lens: getLensFromTags(tags),
    verse_key: verseKeyTag,
    extra_refs: extraRefs.length ? extraRefs : undefined,
    created_at: readString(record.created_at) || readString(record.createdAt) || new Date().toISOString(),
    like_count: readNumber(record.like_count) || readNumber(record.likeCount) || readNumber(record.likesCount),
    comment_count: readNumber(record.comment_count) || readNumber(record.commentCount) || readNumber(record.commentsCount),
    liked_by_me: readBoolean(record.liked_by_me) || readBoolean(record.isLiked) || readBoolean(record.likedByMe),
  }
}
function normalizePosts(source: unknown): Post[] {
  const payload = pickPayload(source, ["posts", "data"])

  return asArray(payload)
    .map((entry) => normalizePost(entry))
    .filter((entry): entry is Post => Boolean(entry))
}

/** Parse join-date from ISO string or numeric epoch (seconds or ms). */
function coalesceJoinedAtRaw(value: unknown): string {
  if (value == null || value === "") return ""
  if (typeof value === "number" && Number.isFinite(value)) {
    const ms = value < 1e12 ? Math.round(value * 1000) : value
    const d = new Date(ms)
    return Number.isNaN(d.getTime()) ? "" : d.toISOString()
  }
  const text = readTrimmedString(value)
  return text
}

/**
 * The QF "Get room members" endpoint does NOT document a per-room join
 * timestamp — only user-profile fields (id, username, isAdmin, ...).
 * In practice the response sometimes includes a `createdAt` field that
 * turns out to be the user's *account* creation date, not the
 * membership join date. Showing that as "Joined today" is misleading
 * for accounts created today who joined an old room, and for old
 * accounts who joined a brand-new room it would show a date from years
 * ago.
 *
 * Only treat a timestamp as a real room-join date if the field name
 * explicitly implies membership (joinedAt / joined_at / memberSince /
 * membership.*). Account-level fields (user.createdAt, user.joiningYear)
 * are deliberately ignored — they belong on a "Member since" line, not
 * a "Joined" line.
 */
function readMemberJoinedAt(record: Record<string, unknown>): string {
  const participation = asRecord(record.participant) ?? asRecord(record.membership)
  const user = asRecord(record.user)

  const candidates: unknown[] = [
    record.joined_at,
    record.joinedAt,
    record.memberSince,
    record.member_since,
    participation?.joined_at,
    participation?.joinedAt,
    participation?.created_at,
    participation?.createdAt,
    participation?.memberSince,
    user?.member_since,
    user?.memberSince,
  ]
  for (const value of candidates) {
    const text = coalesceJoinedAtRaw(value)
    if (text) return text
  }
  return ""
}

function normalizeMember(source: unknown): RoomMember | null {
  const record = asRecord(source)
  if (!record) return null
  const user = asRecord(record.user)
  const userId = readIdentifier(
    record.user_id,
    record.userId,
    user?.id,
    user?.user_id,
    record.id,
  )
  const username = readDisplayName(
    [
      record.username,
      record.name,
      record.displayName,
      user?.username,
      user?.name,
      user?.displayName,
      combineNameParts(record.firstName, record.lastName),
      combineNameParts(user?.firstName, user?.lastName),
    ],
    [userId],
    "Member",
  )
  return {
    user_id: userId,
    username,
    avatar: readAvatarUrl(record, user),
    joined_at: readMemberJoinedAt(record),
    has_reflected_today:
      readBoolean(record.has_reflected_today) ||
      readBoolean(record.hasReflectedToday),
    is_admin: typeof record.isAdmin === "boolean" ? record.isAdmin : undefined,
    is_owner: typeof record.isOwner === "boolean" ? record.isOwner : undefined,
  }
}

function normalizeComment(source: unknown): Comment | null {
  const record = asRecord(source)
  if (!record) return null
  const author = asRecord(record.author)
  const userId = readIdentifier(
    record.user_id,
    record.authorId,
    record.userId,
    author?.user_id,
    author?.id,
  )
  const username = readDisplayName(
    [
      record.username,
      record.name,
      author?.username,
      author?.displayName,
      combineNameParts(author?.firstName, author?.lastName),
    ],
    [userId],
    "Anonymous",
  )
  return {
    id: readIdentifier(record.id),
    post_id: readIdentifier(record.post_id, record.postId),
    user_id: userId,
    username,
    body: readString(record.body),
    created_at: readString(record.created_at) || readString(record.createdAt) || new Date().toISOString(),
  }
}

function normalizeBookmarks(source: unknown): Bookmark[] {
  // QF auth/v1 returns { data: { bookmarks: [...] } } or { data: [...] }
  const record = asRecord(source)
  const inner = asRecord(record?.data)
  const payload = asArray(inner?.bookmarks ?? record?.data ?? pickPayload(source, ["bookmarks", "data"]))
  return payload.map((entry) => {
    const r = asRecord(entry)
    const verseNum = readNumber(r?.verseNumber)
    const key = readNumber(r?.key)
    const verse_key = readString(r?.verse_key) || (key && verseNum ? `${key}:${verseNum}` : "")
    return {
      id: readString(r?.id),
      verse_key,
      created_at: readString(r?.created_at) || readString(r?.createdAt) || new Date().toISOString(),
    }
  })
}

function normalizeCollections(source: unknown): VerseCollection[] {
  const record = asRecord(source)
  const inner = asRecord(record?.data)
  const payload = asArray(inner?.collections ?? record?.data ?? pickPayload(source, ["collections", "data"]))
  return payload.map((entry) => {
    const r = asRecord(entry)
    return {
      id: readString(r?.id),
      name: readString(r?.name),
      verse_count: readNumber(r?.verse_count) || readNumber(r?.bookmarksCount) || readNumber(r?.count),
      created_at: readString(r?.created_at) || readString(r?.createdAt) || new Date().toISOString(),
    }
  })
}
