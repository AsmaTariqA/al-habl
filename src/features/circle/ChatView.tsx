"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import Link from "next/link"
import { Card, ChatIcon, ChevronDownIcon, UsersIcon } from "@/components/ui"
import { CircleSidebar, CircleTopBar } from "@/features/circle/home/CircleHeader"
import { Composer } from "@/features/circle/chat/Composer"
import { MessageItem } from "@/features/circle/chat/MessageItem"
import { useCircleChat, type ChatConnection } from "@/hooks/useCircleChat"
import { markChatRead } from "@/hooks/useChatUnread"
import { qfMembersQueryFn, qfProfileQueryFn, qfRoomQueryFn } from "@/lib/qf/queryFns"
import { qfKeys } from "@/lib/qf/queryKeys"
import { session } from "@/lib/session"

/** Within this many px of the bottom counts as "reading the latest messages". */
const NEAR_BOTTOM_PX = 120
const FLASH_MS = 1600

const CONNECTION_LABEL: Record<ChatConnection, string> = {
  connecting: "Connecting…",
  connected: "Live",
  reconnecting: "Reconnecting…",
  offline: "Offline",
}

function formatDay(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""

  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)

  if (date.toDateString() === today.toDateString()) return "Today"
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday"
  return date.toLocaleDateString([], { month: "long", day: "numeric", year: "numeric" })
}

function sameDay(left: string, right: string) {
  return new Date(left).toDateString() === new Date(right).toDateString()
}

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
}

/** Connected = gold dot, anything else = hollow/muted/red. The text label always carries the meaning. */
function ConnectionBadge({ connection }: { connection: ChatConnection }) {
  const dot =
    connection === "connected"
      ? "bg-ds-accent-page"
      : connection === "offline"
        ? "bg-ds-danger"
        : "border border-ds-text-muted"
  return (
    <span role="status" className="ds-caption flex items-center gap-2 text-ds-text-muted">
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${dot}`} />
      {CONNECTION_LABEL[connection]}
    </span>
  )
}

export function ChatView() {
  const [roomId, setRoomId] = useState<string | null>(null)
  const [draft, setDraft] = useState("")
  const [restoreError, setRestoreError] = useState(false)
  const [unseen, setUnseen] = useState({ roomId: null as string | null, count: 0 })
  const [replyToId, setReplyToId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [flashId, setFlashId] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)
  const composerRef = useRef<HTMLTextAreaElement | null>(null)
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const nearBottomRef = useRef(true)
  const lastIdRef = useRef<{ roomId: string | null; id: string | null }>({ roomId: null, id: null })

  const {
    messages,
    reactionsByMessage,
    sendMessage,
    editMessage,
    deleteMessage,
    toggleReaction,
    sending,
    loading,
    error,
    connection,
    setTyping,
    typingUsers,
    onlineUserIds,
    refresh,
    clearError,
  } = useCircleChat(roomId)
  const userId = session.getUserId()
  const roomQuery = useQuery({
    queryKey: qfKeys.room(roomId ?? ""),
    queryFn: () => qfRoomQueryFn(roomId!),
    enabled: Boolean(roomId),
  })
  const membersQuery = useQuery({
    queryKey: qfKeys.members(roomId ?? ""),
    queryFn: () => qfMembersQueryFn(roomId!),
    enabled: Boolean(roomId),
  })

  const profileQuery = useQuery({
    queryKey: qfKeys.profile(),
    queryFn: qfProfileQueryFn,
    staleTime: 120_000,
    enabled: Boolean(roomId),
  })
  const myAvatar = profileQuery.data?.avatar

  const unseenCount = unseen.roomId === roomId ? unseen.count : 0
  const messagesById = useMemo(() => new Map(messages.map((message) => [message.id, message])), [messages])
  const onlineSet = useMemo(() => new Set(onlineUserIds), [onlineUserIds])
  const nameOf = useCallback(
    (id: string) => membersQuery.data?.find((member) => member.user_id === id)?.username ?? "Member",
    [membersQuery.data],
  )

  const avatarOf = useCallback(
    (id: string) =>
      membersQuery.data?.find((member) => member.user_id === id)?.avatar ?? (id === userId ? myAvatar : undefined),
    [membersQuery.data, myAvatar, userId],
  )

  const replyTarget = replyToId ? (messagesById.get(replyToId) ?? null) : null

  const scrollToBottom = useCallback(() => {
    const list = scrollRef.current
    if (!list) return
    list.scrollTo({ top: list.scrollHeight, behavior: prefersReducedMotion() ? "auto" : "smooth" })
    nearBottomRef.current = true
    setUnseen((current) => (current.count === 0 ? current : { roomId: current.roomId, count: 0 }))
  }, [])

  useEffect(() => {
    if (roomId) return

    const savedRoomId = session.getRoomId()
    if (savedRoomId) {
      setRoomId(savedRoomId)
      return
    }

    let cancelled = false
    async function restoreRoom() {
      try {
        const response = await fetch("/api/circle")
        if (!response.ok) throw new Error("Could not restore the current Circle.")
        const data = (await response.json()) as { room?: { id?: string } | null }
        if (cancelled) return
        if (!data.room?.id) {
          setRestoreError(true)
          return
        }
        session.setRoomId(data.room.id)
        setRoomId(data.room.id)
      } catch {
        if (!cancelled) setRestoreError(true)
      }
    }

    void restoreRoom()
    return () => {
      cancelled = true
    }
  }, [roomId])

  /* New messages: stay pinned if the reader is at the bottom (or sent it), otherwise count them. */
  useEffect(() => {
    const list = scrollRef.current
    const last = messages[messages.length - 1]
    const previous = lastIdRef.current
    lastIdRef.current = { roomId, id: last?.id ?? null }
    if (!list || !last) return

    const isInitialLoad = previous.roomId !== roomId || previous.id === null
    if (isInitialLoad) {
      list.scrollTop = list.scrollHeight
      nearBottomRef.current = true
      return
    }
    if (previous.id === last.id) return

    const previousIndex = messages.findIndex((message) => message.id === previous.id)
    if (previousIndex === -1) return // the old last message was deleted, nothing was appended
    const appended = messages.slice(previousIndex + 1)
    if (appended.length === 0) return

    if (nearBottomRef.current || appended.every((message) => message.user_id === userId)) {
      list.scrollTo({ top: list.scrollHeight, behavior: prefersReducedMotion() ? "auto" : "smooth" })
      nearBottomRef.current = true
    } else {
      const fromOthers = appended.filter((message) => message.user_id !== userId).length
      setUnseen((current) => ({
        roomId,
        count: (current.roomId === roomId ? current.count : 0) + fromOthers,
      }))
    }
  }, [messages, roomId, userId])

  /* Unread badge: the newest message counts as read only while it is actually in view. */
  const markSeen = useCallback(() => {
    if (!roomId || document.visibilityState !== "visible" || !nearBottomRef.current) return
    const last = messages[messages.length - 1]
    if (last) markChatRead(roomId, last.created_at)
  }, [messages, roomId])

  useEffect(() => {
    markSeen()
    document.addEventListener("visibilitychange", markSeen)
    return () => document.removeEventListener("visibilitychange", markSeen)
  }, [markSeen])

  /* On-screen keyboard: size the view to the visual viewport so the composer is never covered (iOS). */
  useEffect(() => {
    const viewport = window.visualViewport
    const root = rootRef.current
    if (!viewport || !root) return
    const fit = () => {
      root.style.height = `${viewport.height}px`
      if (viewport.offsetTop > 0) window.scrollTo(0, 0)
      if (nearBottomRef.current) {
        const list = scrollRef.current
        if (list) list.scrollTop = list.scrollHeight
      }
    }
    viewport.addEventListener("resize", fit)
    return () => {
      viewport.removeEventListener("resize", fit)
      root.style.removeProperty("height")
    }
  }, [])

  useEffect(
    () => () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
    },
    [],
  )

  function handleScroll() {
    const list = scrollRef.current
    if (!list) return
    const near = list.scrollHeight - list.scrollTop - list.clientHeight <= NEAR_BOTTOM_PX
    nearBottomRef.current = near
    if (near) {
      if (unseenCount > 0) setUnseen({ roomId, count: 0 })
      markSeen()
    }
  }

  async function handleSend() {
    const body = draft.trim()
    if (body.length < 2 || sending) return
    setTyping(false)
    const sent = await sendMessage(body, replyTarget ? replyTarget.id : null)
    if (sent) {
      setDraft("")
      setReplyToId(null)
      nearBottomRef.current = true
    }
  }

  const handleReply = useCallback((id: string) => {
    setReplyToId(id)
    setActiveId(null)
    composerRef.current?.focus()
  }, [])

  const handleToggleActions = useCallback((id: string) => {
    setActiveId((current) => (current === id ? null : id))
  }, [])

  const handleStartEdit = useCallback((id: string) => {
    setEditingId(id)
    setActiveId(null)
  }, [])

  const handleCancelEdit = useCallback(() => setEditingId(null), [])

  const handleJump = useCallback((id: string) => {
    const list = scrollRef.current
    const target = list?.querySelector(`[data-message-id="${CSS.escape(id)}"]`)
    if (!target) return
    target.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" })
    setFlashId(id)
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current)
    flashTimerRef.current = setTimeout(() => setFlashId(null), FLASH_MS)
  }, [])

  const memberCount = membersQuery.isPending || !membersQuery.data?.length
    ? roomQuery.data?.member_count
    : membersQuery.data?.length
  const onlineNames = onlineUserIds.map((id) => (id === userId ? "You" : nameOf(id)))
  const activeTypers = Object.keys(typingUsers).map(nameOf)
  const typingLabel = activeTypers.length === 1
    ? `${activeTypers[0]} is typing…`
    : activeTypers.length > 1
      ? `${activeTypers.length} people are typing…`
      : ""
  const offline = connection === "offline"

  return (
    <div
      ref={rootRef}
      className="flex h-dvh min-h-0 overflow-hidden bg-ds-page text-ds-text"
    >
      <CircleSidebar current="/circle/chat" />
      <main className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col gap-3 overflow-hidden px-3 pb-[calc(var(--tabbar-h)+0.75rem)] pt-3 sm:px-5 lg:gap-4 lg:px-7 lg:py-6">
        <CircleTopBar />

        <section className="flex min-h-0 w-full flex-1 flex-col gap-3 lg:gap-4" aria-label="Circle chat">
          <header className="flex shrink-0 flex-wrap items-end justify-between gap-x-4 gap-y-2 pb-1">
            <div className="min-w-0 flex-1">
              <p className="ds-eyebrow uppercase text-ds-accent-page">Circle</p>
              <h1 className="ds-display-sm mt-1 truncate">
                {roomQuery.data?.name ?? (roomId ? "Chat" : "Your circle")}
              </h1>
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-x-4 gap-y-1 pb-1">
              {roomId && <ConnectionBadge connection={connection} />}
              {connection === "connected" && onlineUserIds.length > 0 && (
                <span
                  className="ds-caption flex items-center gap-2 tabular-nums text-ds-text-muted"
                  title={onlineNames.join(", ")}
                >
                  <span aria-hidden="true" className="h-2 w-2 rounded-full bg-ds-accent-page" />
                  {onlineUserIds.length} online
                  <span className="sr-only">: {onlineNames.join(", ")}</span>
                </span>
              )}
              {typeof memberCount === "number" && (
                <span className="flex items-center gap-2 text-ds-text-muted" aria-label={`${memberCount} members`}>
                  <UsersIcon size={16} />
                  <span className="ds-caption tabular-nums">{memberCount}</span>
                </span>
              )}
            </div>
          </header>

          {restoreError ? (
            <div className="flex min-h-0 flex-1 flex-col items-center justify-center rounded-ds-card bg-ds-card px-6 py-10 text-center text-ds-text-on-card">
              <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-ds-inner bg-ds-card-nested text-ds-accent-icon">
                <ChatIcon size={25} />
              </span>
              <h2 className="ds-title">No Circle selected</h2>
              <Link
                href="/profile"
                className="ds-focus mt-5 inline-flex min-h-11 items-center rounded-xl bg-ds-gold px-5 font-semibold text-ds-ink no-underline"
              >
                Choose a Circle
              </Link>
            </div>
          ) : (
            <Card
              className="relative flex min-h-0 flex-1 flex-col overflow-hidden pt-14"
              role="region"
              aria-label="Circle chat messages"
              notchPosition="top-left"
              notchTone="page"
              notchTight
              notch={
                <h2 className="ds-title flex items-center gap-2 px-3 text-ds-text-on-card">
                  <ChatIcon size={18} />
                  Messages
                </h2>
              }
            >
              {offline && (
                <p
                  role="status"
                  className="ds-caption mx-3 mb-2 rounded-xl bg-ds-card-nested px-3 py-2 text-ds-muted-on-card sm:mx-5"
                >
                  You&apos;re offline. Messages will catch up when you reconnect.
                </p>
              )}

              <div className="relative min-h-0 flex-1">
                <div
                  ref={scrollRef}
                  onScroll={handleScroll}
                  role="log"
                  aria-live="polite"
                  aria-relevant="additions"
                  aria-label="Circle messages"
                  aria-busy={loading}
                  tabIndex={0}
                  className="ds-focus h-full overflow-y-auto overscroll-contain px-3 py-4 sm:px-6 lg:px-8"
                >
                  {loading ? (
                    <div className="flex w-full flex-col gap-5 py-4" aria-label="Loading messages">
                      <div className="h-14 w-3/5 rounded-2xl bg-ds-card-nested motion-safe:animate-pulse" />
                      <div className="ml-auto h-16 w-2/3 rounded-2xl bg-ds-card-nested motion-safe:animate-pulse" />
                      <div className="h-12 w-1/2 rounded-2xl bg-ds-card-nested motion-safe:animate-pulse" />
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="flex h-full min-h-56 flex-col items-center justify-center text-center">
                      <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-ds-inner bg-ds-card-nested text-ds-accent-icon">
                        <ChatIcon size={25} />
                      </span>
                      <p className="ds-title">Begin with salaam</p>
                      <p className="ds-small mt-1 text-ds-muted-on-card">
                        Messages from your circle appear here as they&apos;re sent.
                      </p>
                    </div>
                  ) : (
                    <div className="flex min-h-full w-full flex-col justify-end gap-1.5">
                      {messages.map((message, index) => {
                        const mine = message.user_id === userId
                        const previous = messages[index - 1]
                        const startsDay = !previous || !sameDay(previous.created_at, message.created_at)
                        const startsGroup =
                          startsDay || !previous || previous.user_id !== message.user_id
                        const parent = message.reply_to
                          ? (messagesById.get(message.reply_to) ?? null)
                          : undefined

                        return (
                          <div key={message.id} className={startsGroup && !startsDay ? "mt-2.5" : undefined}>
                            {startsDay && (
                              <div
                                role="separator"
                                aria-label={formatDay(message.created_at)}
                                className="my-4 flex justify-center"
                              >
                                <span className="ds-caption rounded-lg bg-ds-card-nested px-3 py-1 text-ds-muted-on-card">
                                  {formatDay(message.created_at)}
                                </span>
                              </div>
                            )}
                            <MessageItem
                              message={message}
                              mine={mine}
                              startsGroup={startsGroup}
                              parent={parent}
                              reactions={reactionsByMessage[message.id] ?? []}
                              currentUserId={userId}
                              nameOf={nameOf}
                              avatarSrc={avatarOf(message.user_id)}
                              online={onlineSet.has(message.user_id)}
                              actionsOpen={activeId === message.id}
                              flash={flashId === message.id}
                              editing={editingId === message.id}
                              onToggleActions={handleToggleActions}
                              onReply={handleReply}
                              onReact={toggleReaction}
                              onStartEdit={handleStartEdit}
                              onCancelEdit={handleCancelEdit}
                              onSaveEdit={editMessage}
                              onDelete={deleteMessage}
                              onJump={handleJump}
                            />
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>

                {unseenCount > 0 && (
                  <button
                    type="button"
                    onClick={scrollToBottom}
                    className="ds-focus absolute bottom-3 left-1/2 flex min-h-10 -translate-x-1/2 items-center gap-2 rounded-xl bg-ds-gold px-4 text-sm font-semibold text-ds-ink"
                  >
                    {unseenCount === 1 ? "1 new message" : `${unseenCount} new messages`}
                    <ChevronDownIcon size={16} />
                  </button>
                )}
              </div>

              {error && (
                <div
                  role="alert"
                  className="mx-3 mb-2 flex items-center justify-between gap-3 rounded-xl bg-ds-danger-subtle px-3 py-2 text-sm text-ds-danger-on-card sm:mx-5"
                >
                  <span>{error}</span>
                  <span className="flex shrink-0 gap-3">
                    {error.startsWith("Could not load") && (
                      <button type="button" onClick={refresh} className="ds-focus min-h-8 rounded-lg font-semibold underline">
                        Retry
                      </button>
                    )}
                    <button type="button" onClick={clearError} className="ds-focus min-h-8 rounded-lg font-semibold">
                      Dismiss
                    </button>
                  </span>
                </div>
              )}

              <div className="flex min-h-5 shrink-0 items-center px-4 sm:px-7 lg:px-10">
                <p role="status" className="flex items-center gap-1.5 text-xs leading-4 text-ds-muted-on-card">
                  {typingLabel && (
                    <>
                      <span aria-hidden="true" className="flex items-center gap-0.5">
                        <span className="h-1 w-1 rounded-full bg-ds-accent-icon motion-safe:animate-pulse" />
                        <span className="h-1 w-1 rounded-full bg-ds-accent-icon motion-safe:animate-pulse [animation-delay:150ms]" />
                        <span className="h-1 w-1 rounded-full bg-ds-accent-icon motion-safe:animate-pulse [animation-delay:300ms]" />
                      </span>
                      {typingLabel}
                    </>
                  )}
                </p>
              </div>

              <Composer
                value={draft}
                onChange={setDraft}
                onSubmit={() => void handleSend()}
                sending={sending}
                replyingTo={
                  replyTarget
                    ? {
                        name: replyTarget.user_id === userId ? "yourself" : replyTarget.username || "Member",
                        body: replyTarget.body,
                      }
                    : null
                }
                onCancelReply={() => setReplyToId(null)}
                onTyping={setTyping}
                onFocus={() => {
                  if (!nearBottomRef.current) return
                  requestAnimationFrame(() => {
                    const list = scrollRef.current
                    if (list) list.scrollTop = list.scrollHeight
                  })
                }}
                textareaRef={composerRef}
              />
            </Card>
          )}
        </section>
      </main>
    </div>
  )
}
