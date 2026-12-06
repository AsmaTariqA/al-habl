"use client"

import { useState } from "react"
import type { Ref } from "react"
import { Avatar, Button, Card, ChevronDownIcon, Chip, CloseIcon, Modal, TrashIcon, cn } from "@/components/ui"
import { FormError, ModalPanel } from "@/features/profile/parts"
import { LENSES, LENS_LABELS, type Lens } from "@/lib/circle-constants"
import { MAX_EXTRA_REFS, parseVerseRef } from "@/lib/quran-meta"
import type { Comment, Post } from "@/types/circle"
import { timeAgo } from "./format"

/**
 * The reflection section: the composer first (write before you read), then the circle's reflections as posts, newest
 * first. Two show at first; "See all posts" opens the rest in the same list (no dialog).
 */
export const MIN_REFLECTION = 15

/** how many reflections show before "See all posts" */
const VISIBLE_POSTS = 2

/** A hairline that reads on the ink card in both themes (a little stronger than the --ds-border token). */
const LINE = "border-ds-text-on-card/20"

export type CirclePaneProps = {
  posts: Post[]
  loading: boolean
  error: string | null
  userId: string | null
  commentsByPost: Record<string, Comment[]>
  loadingComments: Record<string, boolean>
  onLike: (postId: string) => void
  onLoadComments: (postId: string) => void
  onAddComment: (postId: string, body: string) => Promise<unknown>
  /** deletes one of the person's own reflections; resolves null when it is gone, or a message when it could not be */
  onDelete: (postId: string) => Promise<string | null>
  composer: {
    value: string
    onChange: (value: string) => void
    lens: Lens
    onLens: (lens: Lens) => void
    submitting: boolean
    message: string | null
    onSubmit: () => void
    /** ayahs added besides the day's ayah (references only) */
    refs: string[]
    onRefs: (refs: string[]) => void
  }
  /** lets "Reflect on this" move focus into the composer */
  composerRef: Ref<HTMLTextAreaElement>
  className?: string
}

const HeartIcon = ({ filled }: { filled: boolean }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.7" aria-hidden>
    <path d="M12 20s-7-4.3-7-10a4 4 0 0 1 7-2.4A4 4 0 0 1 19 10c0 5.7-7 10-7 10Z" />
  </svg>
)

const BubbleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
    <path d="M6 6h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9l-4 3V8a2 2 0 0 1 2-2Z" />
  </svg>
)

const REF_CHIP = "inline-flex h-8 items-center gap-1.5 rounded-lg bg-ds-card px-2.5 text-xs font-semibold text-ds-text-on-card pointer-coarse:h-11"

/** An ayah reference as a gold link that opens the ayah on Quran.com (2:255 -> quran.com/2:255). */
function RefLink({ verseKey }: { verseKey: string }) {
  return (
    <a
      href={`https://quran.com/${verseKey}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open ayah ${verseKey} on Quran.com`}
      className="ds-focus inline-flex min-h-8 items-center justify-center rounded-lg bg-ds-text-on-card/10 px-2.5 pointer-coarse:min-h-11 pointer-coarse:min-w-11 text-xs font-semibold tabular-nums text-ds-accent-text no-underline hover:underline"
    >
      {verseKey}
    </a>
  )
}

/** The ayahs a post refers to: the day's ayah and any the author added, each a link to Quran.com. */
function PostRefs({ verseKey, extra }: { verseKey?: string; extra?: string[] }) {
  const refs = [...(verseKey ? [verseKey] : []), ...(extra ?? []).filter((r) => r !== verseKey)]
  if (!refs.length) return null
  return (
    <p className="flex flex-wrap items-center gap-1.5">
      <span className="sr-only">Ayahs:</span>
      {refs.map((ref) => (
        <RefLink key={ref} verseKey={ref} />
      ))}
    </p>
  )
}

/** The composer's "add an ayah" control: type a reference such as 2:255; it is kept as a reference chip. */
function RefAdder({ refs, onRefs }: { refs: string[]; onRefs: (refs: string[]) => void }) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState("")
  const [error, setError] = useState<string | null>(null)

  function add() {
    const ref = parseVerseRef(value)
    if (!ref) return setError("Use an ayah like 2:255")
    if (refs.includes(ref)) return setError("Already added")
    onRefs([...refs, ref])
    setValue("")
    setError(null)
    setOpen(false)
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {refs.map((ref) => (
        <span key={ref} className={REF_CHIP}>
          <span className="tabular-nums">{ref}</span>
          <button
            type="button"
            onClick={() => onRefs(refs.filter((r) => r !== ref))}
            aria-label={`Remove ayah ${ref}`}
            className="ds-focus -mr-1 inline-flex h-6 w-6 items-center justify-center rounded-md pointer-coarse:h-11 pointer-coarse:w-11 text-ds-muted-on-card hover:text-ds-text-on-card"
          >
            <CloseIcon size={12} />
          </button>
        </span>
      ))}
      {open ? (
        <span className="inline-flex items-center gap-1.5">
          <input
            autoFocus
            inputMode="text"
            aria-label="Ayah reference, for example 2:255"
            aria-invalid={error ? true : undefined}
            placeholder="2:255"
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setError(null)
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                add()
              } else if (e.key === "Escape") {
                setOpen(false)
              }
            }}
            className="ds-focus h-8 w-24 rounded-lg border border-ds-text-on-card/25 bg-ds-card px-2.5 text-sm pointer-coarse:h-11 pointer-coarse:text-base text-ds-text-on-card outline-none placeholder:text-ds-muted-on-card focus:border-ds-text-on-card/55"
          />
          <button type="button" onClick={add} className="ds-focus ds-caption h-8 rounded-lg bg-ds-gold px-3 font-semibold text-ds-ink pointer-coarse:h-11">
            Add
          </button>
          <button type="button" onClick={() => setOpen(false)} className="ds-focus ds-caption h-8 rounded-lg px-2 font-semibold text-ds-muted-on-card pointer-coarse:h-11">
            Cancel
          </button>
        </span>
      ) : refs.length < MAX_EXTRA_REFS ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="ds-focus ds-caption inline-flex h-8 items-center rounded-lg px-2 font-semibold text-ds-accent-text underline underline-offset-4 pointer-coarse:h-11"
        >
          + Add an ayah
        </button>
      ) : null}
      {error ? (
        <span role="alert" className="ds-caption text-ds-danger-on-card">
          {error}
        </span>
      ) : null}
    </div>
  )
}

/**
 * A reflection opened in a dialog: one panel with the whole text, the likes and the comments, set apart by thin lines
 * and bordered boxes (without them the text and the comments blur into the dialog in the dark theme).
 */
function PostThread({
  post,
  comments,
  loadingComments,
  onLike,
  onAddComment,
}: {
  post: Post
  comments: Comment[] | undefined
  loadingComments: boolean
  onLike: () => void
  onAddComment: (body: string) => Promise<unknown>
}) {
  const [draft, setDraft] = useState("")

  async function send() {
    const body = draft.trim()
    if (!body) return
    setDraft("")
    const created = await onAddComment(body)
    if (!created) setDraft(body)
  }

  const count = comments?.length ?? post.comment_count

  return (
    <ModalPanel className="flex flex-col text-left">
      <div className="flex flex-col gap-3 p-5 sm:p-6">
        <p dir="auto" className="whitespace-pre-line break-words text-[0.95rem] leading-7">
          {post.body}
        </p>
        <PostRefs verseKey={post.verse_key} extra={post.extra_refs} />
      </div>

      <div className={cn("flex items-center border-y px-3 py-1", LINE)}>
        <button
          type="button"
          onClick={onLike}
          aria-pressed={post.liked_by_me}
          className={cn(
            "ds-focus inline-flex h-11 items-center gap-2 rounded-full px-3 transition-colors hover:bg-ds-text-on-card/10",
            post.liked_by_me ? "text-ds-accent-text" : "text-ds-muted-on-card",
          )}
        >
          <HeartIcon filled={post.liked_by_me} />
          <span className="ds-small tabular-nums">
            {post.like_count} {post.like_count === 1 ? "like" : "likes"}
          </span>
        </button>
      </div>

      <section aria-label="Comments" className="flex flex-col gap-3 p-5 sm:p-6">
        <h3 className="ds-title">Comments{count > 0 ? ` (${count})` : ""}</h3>
        <div className="ds-scroll flex max-h-64 flex-col gap-2 overflow-y-auto pr-1">
          {loadingComments ? (
            <span aria-hidden className="block h-4 w-2/3 animate-pulse rounded-full bg-ds-text-on-card/15" />
          ) : (comments ?? []).length === 0 ? (
            <p className="ds-small text-ds-muted-on-card">No comments yet. Start the conversation.</p>
          ) : (
            (comments ?? []).map((c) => (
              <div key={c.id} className={cn("rounded-ds-inner border px-4 py-3", LINE)}>
                <p className="ds-caption text-ds-muted-on-card">
                  <span className="font-semibold text-ds-text-on-card">{c.username}</span> · {timeAgo(c.created_at)}
                </p>
                <p dir="auto" className="ds-small break-words leading-6">
                  {c.body}
                </p>
              </div>
            ))
          )}
        </div>
        <form
          className={cn("flex gap-2 border-t pt-4", LINE)}
          onSubmit={(e) => {
            e.preventDefault()
            void send()
          }}
        >
          <input
            aria-label="Write a comment"
            dir="auto"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Write a comment…"
            className="ds-focus ds-small h-11 min-w-0 flex-1 rounded-xl pointer-coarse:text-base border border-ds-text-on-card/25 bg-transparent px-4 text-ds-text-on-card outline-none transition-colors placeholder:text-ds-muted-on-card focus:border-ds-text-on-card/55"
          />
          <Button type="submit" size="md" disabled={!draft.trim()}>
            Send
          </Button>
        </form>
      </section>
    </ModalPanel>
  )
}

/** "Delete this reflection?": keeping it is the gold default, deleting is the quiet red outline. */
function DeleteDialog({
  post,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  post: Post
  busy: boolean
  error: string | null
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <Modal open onClose={onCancel} title="Delete this reflection?" description="It leaves your circle for everyone. This can't be undone.">
      <ModalPanel className="flex flex-col gap-4 p-5 sm:p-6">
        {/* the clamp sits on the inner text: padding on a clamped element lets the next line peek through */}
        <div className={cn("rounded-ds-inner border px-4 py-3", LINE)}>
          <p dir="auto" className="ds-small line-clamp-3 break-words text-ds-muted-on-card">
            {post.body}
          </p>
        </div>
        <FormError>{error}</FormError>
        <div className="flex flex-wrap justify-center gap-3">
          <Button size="md" onClick={onCancel} disabled={busy}>
            Keep it
          </Button>
          <Button variant="outline" size="md" onClick={onConfirm} disabled={busy} className="text-ds-danger-on-card">
            {busy ? "Deleting…" : "Delete"}
          </Button>
        </div>
      </ModalPanel>
    </Modal>
  )
}

/**
 * A reflection as a post, like on Quran Reflect: author, text, the ayahs it refers to (links to Quran.com), likes and
 * comments. Long text is cut with "Read more", which opens the post in a dialog; a reflection of your own can be deleted.
 */
function PostCard({
  post,
  mine,
  comments,
  loadingComments,
  onLike,
  onLoadComments,
  onAddComment,
  onDelete,
}: {
  post: Post
  mine: boolean
  comments: Comment[] | undefined
  loadingComments: boolean
  onLike: () => void
  onLoadComments: () => void
  onAddComment: (body: string) => Promise<unknown>
  onDelete: () => Promise<string | null>
}) {
  const [open, setOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const long = post.body.trim().length > 220
  const lens = LENSES.includes(post.lens as Lens) ? LENS_LABELS[post.lens as Lens] : null
  // a reflection still being sent has no id to delete yet
  const canDelete = mine && !post.id.startsWith("temp-")

  function openThread() {
    setOpen(true)
    onLoadComments()
  }

  async function confirmDelete() {
    setDeleting(true)
    setDeleteError(null)
    const problem = await onDelete().catch(() => "We couldn't delete that reflection. Please try again.")
    setDeleting(false)
    if (problem) return setDeleteError(problem)
    // on success the post leaves the list and this card goes with it
    setConfirming(false)
  }

  return (
    <>
      <article className={cn("flex min-w-0 flex-col gap-3 rounded-ds-inner border p-4 sm:p-5", LINE)}>
        <header className="flex items-center gap-3">
          <Avatar name={post.username} src={post.avatar} tone="gold" />
          <div className="min-w-0 flex-1">
            <p className="ds-small truncate font-semibold">
              {post.username}
              {mine ? <span className="ds-caption font-normal text-ds-muted-on-card"> (you)</span> : null}
            </p>
            <p className="ds-caption text-ds-muted-on-card">{timeAgo(post.created_at)}</p>
          </div>
          {lens ? <Chip tone="paper">{lens}</Chip> : null}
        </header>

        <p dir="auto" className="line-clamp-5 whitespace-pre-line break-words text-[0.95rem] leading-7">
          {post.body}
        </p>
        {long ? (
          <button type="button" onClick={openThread} className="ds-focus ds-small -mt-1 w-fit rounded-lg font-semibold text-ds-accent-text underline underline-offset-4">
            Read more
          </button>
        ) : null}
        <PostRefs verseKey={post.verse_key} extra={post.extra_refs} />

        <footer className={cn("-mb-1 mt-1 flex flex-wrap items-center gap-1 border-t pt-2 text-ds-muted-on-card", LINE)}>
          <button
            type="button"
            onClick={onLike}
            aria-pressed={post.liked_by_me}
            aria-label={`${post.liked_by_me ? "Unlike" : "Like"}, ${post.like_count} ${post.like_count === 1 ? "like" : "likes"}`}
            className={cn("ds-focus inline-flex h-11 items-center gap-2 rounded-full px-3 transition-colors hover:bg-ds-text-on-card/10", post.liked_by_me && "text-ds-accent-text")}
          >
            <HeartIcon filled={post.liked_by_me} />
            <span className="ds-small tabular-nums">{post.like_count}</span>
          </button>
          <button
            type="button"
            onClick={openThread}
            aria-haspopup="dialog"
            aria-label={`Open comments, ${post.comment_count}`}
            className="ds-focus inline-flex h-11 items-center gap-2 rounded-full px-3 transition-colors hover:bg-ds-text-on-card/10"
          >
            <BubbleIcon />
            <span className="ds-small tabular-nums">{post.comment_count}</span>
          </button>
          {canDelete ? (
            <button
              type="button"
              onClick={() => {
                setDeleteError(null)
                setConfirming(true)
              }}
              aria-haspopup="dialog"
              aria-label="Delete your reflection"
              className="ds-focus ml-auto inline-flex h-11 items-center gap-2 rounded-full px-3 transition-colors hover:bg-ds-text-on-card/10 hover:text-ds-danger-on-card"
            >
              <TrashIcon size={16} />
              <span className="ds-small">Delete</span>
            </button>
          ) : null}
        </footer>
        {!confirming && deleteError ? (
          <p role="alert" className="ds-caption -mt-1 text-ds-danger-on-card">
            {deleteError}
          </p>
        ) : null}
      </article>

      {open ? (
        <Modal open onClose={() => setOpen(false)} size="lg" title={post.username} description={`${timeAgo(post.created_at)}${lens ? ` · ${lens}` : ""}`}>
          <PostThread post={post} comments={comments} loadingComments={loadingComments} onLike={onLike} onAddComment={onAddComment} />
        </Modal>
      ) : null}
      {confirming ? <DeleteDialog post={post} busy={deleting} error={deleteError} onCancel={() => setConfirming(false)} onConfirm={() => void confirmDelete()} /> : null}
    </>
  )
}

function FeedSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy aria-label="Loading reflections">
      {[0, 1].map((i) => (
        <div key={i} className={cn("flex flex-col gap-3 rounded-ds-inner border p-4 sm:p-5", LINE)}>
          <div className="flex items-center gap-3">
            <span className="h-9 w-9 animate-pulse rounded-full bg-ds-text-on-card/15" />
            <span className="h-4 w-32 animate-pulse rounded-full bg-ds-text-on-card/15" />
          </div>
          <span className="h-4 w-full animate-pulse rounded-full bg-ds-text-on-card/15" />
          <span className="h-4 w-4/5 animate-pulse rounded-full bg-ds-text-on-card/15" />
        </div>
      ))}
    </div>
  )
}

function PostList({ posts, p }: { posts: Post[]; p: Omit<CirclePaneProps, "composerRef"> }) {
  return (
    <ol className="flex list-none flex-col gap-3">
      {posts.map((post) => (
        <li key={post.id}>
          <PostCard
            post={post}
            mine={p.userId !== null && post.user_id === p.userId}
            comments={p.commentsByPost[post.id]}
            loadingComments={Boolean(p.loadingComments[post.id])}
            onLike={() => p.onLike(post.id)}
            onLoadComments={() => p.onLoadComments(post.id)}
            onAddComment={(body) => p.onAddComment(post.id, body)}
            onDelete={() => p.onDelete(post.id)}
          />
        </li>
      ))}
    </ol>
  )
}

export function CirclePane({ composerRef, ...p }: CirclePaneProps) {
  const [focused, setFocused] = useState(false)
  const [showAll, setShowAll] = useState(false)
  const c = p.composer
  const ready = c.value.trim().length >= MIN_REFLECTION
  const visible = showAll ? p.posts : p.posts.slice(0, VISIBLE_POSTS)

  return (
    <Card
      className={cn("relative flex flex-col pt-16", p.className)}
      role="region"
      aria-label="Reflections"
      notchPosition="top-left"
      notchTight
      notch={
        <h2 className="ds-display-sm flex items-center gap-3 px-3 text-ds-text">
          Reflections
          {p.posts.length > 0 ? <span className="ds-small rounded-full bg-ds-gold px-2.5 py-0.5 font-semibold text-ds-ink tabular-nums">{p.posts.length}</span> : null}
        </h2>
      }
    >
      {/* composer first (write before you read others); the Post button lives in its notch */}
      <div className="px-3 pb-4 pt-1 sm:px-4">
        <Card
          tone="nested"
          radius="md"
          notchPosition="bottom-right"
          notchTone="surface"
          notchTight
          notch={
            <Button size="md" onClick={c.onSubmit} disabled={c.submitting || !ready} aria-label="Post your reflection">
              {c.submitting ? "Posting…" : "Post"}
            </Button>
          }
          className="flex flex-col gap-2 p-4 pb-3"
        >
          <label htmlFor="reflection" className="sr-only">
            Your reflection
          </label>
          <textarea
            id="reflection"
            ref={composerRef}
            value={c.value}
            onChange={(e) => c.onChange(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && ready && !c.submitting) {
                e.preventDefault()
                c.onSubmit()
              }
            }}
            rows={focused || c.value ? 4 : 3}
            placeholder="Write your reflection on this ayah…"
            className="ds-focus ds-small w-full resize-none rounded-lg bg-transparent leading-7 pointer-coarse:text-base text-ds-text-on-card outline-none placeholder:text-ds-muted-on-card"
          />
          <RefAdder refs={c.refs} onRefs={c.onRefs} />
          <div className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 pr-28">
            <label className="flex min-w-0 items-center gap-2">
              <span className="ds-caption text-ds-muted-on-card">Lens</span>
              <span className="relative inline-flex min-w-0">
                <select
                  value={c.lens}
                  onChange={(e) => c.onLens(e.target.value as Lens)}
                  className="ds-focus ds-caption h-10 max-w-full min-w-0 cursor-pointer pointer-coarse:h-11 pointer-coarse:text-base appearance-none rounded-full border border-ds-text-on-card/25 bg-ds-card py-0 pl-4 pr-10 font-semibold text-ds-text-on-card"
                >
                  {LENSES.map((item) => (
                    <option key={item} value={item} className="bg-ds-card text-ds-text-on-card">
                      {LENS_LABELS[item]}
                    </option>
                  ))}
                </select>
                <ChevronDownIcon size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ds-muted-on-card" />
              </span>
            </label>
            <p role="status" className={cn("ds-caption tabular-nums", ready || c.message ? "text-ds-accent-text" : "text-ds-muted-on-card")}>
              {c.message ?? (ready ? "Ctrl + Enter to post" : `${c.value.trim().length}/${MIN_REFLECTION} characters`)}
            </p>
          </div>
        </Card>
      </div>

      <div className="px-4 pb-5 sm:px-6">
        {p.error ? (
          <p role="alert" className="ds-small mb-3 text-ds-danger-on-card">
            {p.error}
          </p>
        ) : null}

        {p.loading ? (
          <FeedSkeleton />
        ) : p.posts.length === 0 ? (
          <div className={cn("flex flex-col items-center gap-1 rounded-ds-inner border px-6 py-10 text-center", LINE)}>
            <p className="ds-title">Be the first to reflect</p>
            <p className="ds-small text-ds-muted-on-card">Your circle is waiting to hear what this ayah stirred in you.</p>
          </div>
        ) : (
          <>
            <PostList posts={visible} p={p} />
            {p.posts.length > VISIBLE_POSTS ? (
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                aria-expanded={showAll}
                className={cn("ds-focus ds-small mt-3 min-h-11 w-full rounded-xl border px-4 font-semibold text-ds-accent-text transition-colors hover:bg-ds-text-on-card/10", LINE)}
              >
                {showAll ? "Show fewer posts" : `See all posts (${p.posts.length})`}
              </button>
            ) : null}
          </>
        )}
      </div>
    </Card>
  )
}
