"use client"

import { memo, useEffect, useRef, useState, type MouseEvent } from "react"
import { Avatar, CloseIcon, EditIcon, ReplyIcon, SmileIcon, TrashIcon } from "@/components/ui"
import {
  MESSAGE_MAX,
  MESSAGE_MIN,
  REACTION_EMOJIS,
  type ChatMessage,
  type ChatReaction,
} from "@/hooks/useCircleChat"
import { LENS_LABELS, type Lens } from "@/lib/circle-constants"

/** Your own messages are the one paper tile: ink text on the palette's paper, in both themes. */
const MINE_BG = "bg-ds-inverse"
const MINE_TEXT = "text-ds-ink"

function formatTime(iso: string) {
  const date = new Date(iso)
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
}

export type MessageItemProps = {
  message: ChatMessage
  mine: boolean
  /** First message of a run by this author: shows the name and avatar. */
  startsGroup: boolean
  /** undefined = not a reply, null = a reply whose original no longer exists. */
  parent: ChatMessage | null | undefined
  reactions: ChatReaction[]
  currentUserId: string | null
  nameOf: (userId: string) => string
  avatarSrc?: string
  online: boolean
  actionsOpen: boolean
  flash: boolean
  editing: boolean
  onToggleActions: (id: string) => void
  onReply: (id: string) => void
  onReact: (id: string, emoji: string) => void
  onStartEdit: (id: string) => void
  onCancelEdit: () => void
  onSaveEdit: (id: string, body: string) => Promise<boolean>
  onDelete: (id: string) => void
  onJump: (id: string) => void
}

const ACTION =
  "ds-focus inline-flex h-9 w-9 items-center justify-center rounded-lg text-ds-muted-on-card transition-colors hover:bg-ds-card-nested hover:text-ds-text-on-card md:h-8 md:w-8"

function MessageItemBase({
  message,
  mine,
  startsGroup,
  parent,
  reactions,
  currentUserId,
  nameOf,
  avatarSrc,
  online,
  actionsOpen,
  flash,
  editing,
  onToggleActions,
  onReply,
  onReact,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onDelete,
  onJump,
}: MessageItemProps) {
  const [picker, setPicker] = useState(false)
  const [editDraft, setEditDraft] = useState(message.body)
  const [saving, setSaving] = useState(false)
  const editRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    if (!editing) return
    const textarea = editRef.current
    if (!textarea) return
    textarea.focus()
    textarea.setSelectionRange(textarea.value.length, textarea.value.length)
  }, [editing])

  // Group reactions by emoji in a fixed order, then any custom emoji.
  const grouped = new Map<string, { count: number; mine: boolean; names: string[] }>()
  for (const reaction of reactions) {
    const entry = grouped.get(reaction.emoji) ?? { count: 0, mine: false, names: [] }
    entry.count += 1
    entry.mine ||= reaction.user_id === currentUserId
    entry.names.push(reaction.user_id === currentUserId ? "You" : nameOf(reaction.user_id))
    grouped.set(reaction.emoji, entry)
  }
  const order = (emoji: string) => {
    const index = (REACTION_EMOJIS as readonly string[]).indexOf(emoji)
    return index === -1 ? REACTION_EMOJIS.length : index
  }
  const chips = [...grouped.entries()].sort((a, b) => order(a[0]) - order(b[0]))

  const showActions = actionsOpen || picker

  function handleBubbleClick(event: MouseEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("button, textarea, a")) return
    onToggleActions(message.id)
  }

  async function save() {
    const body = editDraft.trim()
    if (saving || body.length < MESSAGE_MIN) return
    if (body === message.body) {
      onCancelEdit()
      return
    }
    setSaving(true)
    const ok = await onSaveEdit(message.id, body)
    setSaving(false)
    if (ok) onCancelEdit()
  }

  return (
    <div
      data-message-id={message.id}
      className={`group flex items-end gap-2 ${mine ? "justify-end" : "justify-start"}`}
    >
      {!mine &&
        (startsGroup ? (
          <span className="relative mb-1 shrink-0">
            <Avatar name={message.username} src={avatarSrc} size="md" className="h-8 w-8 text-xs" />
            {online && (
              <span
                role="img"
                aria-label="Online"
                className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-ds-gold ring-2 ring-ds-card"
              />
            )}
          </span>
        ) : (
          <span className="w-8 shrink-0" aria-hidden="true" />
        ))}

      <div className={`flex min-w-0 max-w-[88%] flex-col sm:max-w-[80%] ${mine ? "items-end" : "items-start"}`}>
        {startsGroup && !mine && (
          <span dir="auto" className="ds-caption mb-1 px-1 text-ds-muted-on-card">
            {message.username || "Member"}
          </span>
        )}

        <div className="relative min-w-0 max-w-full">
        <div
          onClick={handleBubbleClick}
          className={`min-w-0 rounded-2xl px-3.5 py-2.5 ${editing ? "w-full min-w-[min(18rem,70vw)]" : ""} ${
            mine ? `${MINE_BG} ${MINE_TEXT}` : "bg-ds-card-nested"
          } ${flash ? "ring-2 ring-ds-paper" : ""}`}
        >
          {parent !== undefined && (
            <button
              type="button"
              disabled={parent === null}
              onClick={() => parent && onJump(parent.id)}
              className={`ds-focus mb-2 block w-full min-w-0 rounded-lg border-s-2 border-current/40 bg-black/10 px-2.5 py-1.5 text-start disabled:cursor-default ${
                mine ? MINE_TEXT : "text-ds-text-on-card"
              }`}
            >
              {parent ? (
                <>
                  <span dir="auto" className="block truncate text-xs font-semibold">
                    {parent.user_id === currentUserId ? "You" : parent.username || "Member"}
                  </span>
                  <span dir="auto" className="line-clamp-2 text-xs opacity-80 [overflow-wrap:anywhere]">
                    {parent.body}
                  </span>
                </>
              ) : (
                <span className="text-xs italic opacity-70">Original message deleted</span>
              )}
            </button>
          )}

          {message.lens && (
            <span
              className={`mb-1.5 inline-flex text-[0.7rem] font-semibold uppercase tracking-wide ${
                mine ? "text-ds-ink opacity-70" : "text-ds-accent-text"
              }`}
            >
              {LENS_LABELS[message.lens as Lens] ?? message.lens}
            </span>
          )}

          {editing ? (
            <div>
              <textarea
                ref={editRef}
                dir="auto"
                aria-label="Edit message"
                rows={2}
                maxLength={MESSAGE_MAX}
                value={editDraft}
                onChange={(event) => setEditDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") {
                    event.preventDefault()
                    onCancelEdit()
                  } else if (
                    event.key === "Enter" &&
                    !event.shiftKey &&
                    !event.nativeEvent.isComposing &&
                    window.matchMedia("(pointer: fine)").matches
                  ) {
                    event.preventDefault()
                    void save()
                  }
                }}
                className="ds-focus w-full resize-y rounded-lg bg-ds-card px-2.5 py-2 text-base leading-6 text-ds-text-on-card outline-none rtl:font-[family-name:var(--font-arabic)] rtl:text-lg rtl:leading-[1.9]"
              />
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onCancelEdit}
                  className="ds-focus min-h-9 rounded-lg px-3 text-sm font-semibold text-ds-text-on-card hover:bg-ds-card"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void save()}
                  disabled={saving || editDraft.trim().length < MESSAGE_MIN}
                  className="ds-focus min-h-9 rounded-lg bg-ds-gold px-3 text-sm font-semibold text-ds-ink disabled:opacity-40"
                >
                  Save
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* dir="auto" picks direction per message; rtl: swaps in Amiri with Arabic line-height. */}
              <p
                dir="auto"
                className={`ds-small whitespace-pre-wrap [overflow-wrap:anywhere] rtl:font-[family-name:var(--font-arabic)] rtl:text-lg rtl:leading-[1.9] ${
                  mine ? MINE_TEXT : "text-ds-text-on-card"
                }`}
              >
                {message.body}
              </p>
              <div className="mt-1 flex items-center justify-end gap-1.5">
                {message.edited_at && (
                  <span className={`ds-caption ${mine ? "opacity-70" : "text-ds-muted-on-card"}`}>edited</span>
                )}
                <time
                  className={`ds-caption ${mine ? "opacity-70" : "text-ds-muted-on-card"}`}
                  dateTime={message.created_at}
                >
                  {formatTime(message.created_at)}
                </time>
              </div>
            </>
          )}
        </div>

        {!editing && (
          <div
            role="toolbar"
            aria-label="Message actions"
            className={`mt-1 items-center gap-0.5 whitespace-nowrap rounded-xl border border-ds-border bg-ds-card p-0.5 ${
              showActions ? "flex" : "hidden md:flex"
            } md:absolute md:top-1/2 md:mt-0 md:-translate-y-1/2 ${mine ? "md:right-full md:mr-2" : "md:left-full md:ml-2"} ${
              showActions
                ? "md:pointer-events-auto md:opacity-100"
                : "md:pointer-events-none md:opacity-0 md:group-focus-within:pointer-events-auto md:group-focus-within:opacity-100 md:group-hover:pointer-events-auto md:group-hover:opacity-100"
            }`}
          >
            {picker ? (
              <>
                {REACTION_EMOJIS.map((emoji) => {
                  const active = grouped.get(emoji)?.mine ?? false
                  return (
                    <button
                      key={emoji}
                      type="button"
                      aria-label={`React with ${emoji}`}
                      aria-pressed={active}
                      onClick={() => {
                        onReact(message.id, emoji)
                        setPicker(false)
                      }}
                      className={`ds-focus inline-flex h-9 w-9 items-center justify-center rounded-lg text-lg hover:bg-ds-card-nested md:h-8 md:w-8 ${
                        active ? "bg-ds-card-nested" : ""
                      }`}
                    >
                      {emoji}
                    </button>
                  )
                })}
                <button type="button" className={ACTION} aria-label="Close reactions" title="Close" onClick={() => setPicker(false)}>
                  <CloseIcon size={14} />
                </button>
              </>
            ) : (
              <>
                <button type="button" className={ACTION} aria-label="Reply" title="Reply" onClick={() => onReply(message.id)}>
                  <ReplyIcon size={16} />
                </button>
                <button type="button" className={ACTION} aria-label="Add reaction" title="React" onClick={() => setPicker(true)}>
                  <SmileIcon size={16} />
                </button>
                {mine && (
                  <>
                    <button
                      type="button"
                      className={ACTION}
                      aria-label="Edit message"
                      title="Edit"
                      onClick={() => {
                        setEditDraft(message.body)
                        onStartEdit(message.id)
                      }}
                    >
                      <EditIcon size={16} />
                    </button>
                    <button type="button" className={ACTION} aria-label="Delete message" title="Delete" onClick={() => onDelete(message.id)}>
                      <TrashIcon size={16} />
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        )}
        </div>

        {chips.length > 0 && (
          <div className={`mt-1.5 flex flex-wrap gap-1 ${mine ? "justify-end" : "justify-start"}`}>
            {chips.map(([emoji, info]) => (
              <button
                key={emoji}
                type="button"
                aria-pressed={info.mine}
                aria-label={`${emoji} ${info.count}: ${info.names.join(", ")}`}
                title={info.names.join(", ")}
                onClick={() => onReact(message.id, emoji)}
                className={`ds-focus inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold tabular-nums ${
                  info.mine
                    ? `${MINE_BG} ${MINE_TEXT}`
                    : "bg-ds-card-nested text-ds-text-on-card"
                }`}
              >
                <span aria-hidden="true" className="text-sm leading-none">{emoji}</span>
                {info.count}
              </button>
            ))}
          </div>
        )}

      </div>
    </div>
  )
}

export const MessageItem = memo(MessageItemBase)
