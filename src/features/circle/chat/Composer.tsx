"use client"

import { useEffect, type RefObject } from "react"
import { CloseIcon, ReplyIcon } from "@/components/ui"
import { MESSAGE_MAX, MESSAGE_MIN } from "@/hooks/useCircleChat"

const MAX_HEIGHT = 120

export type ReplyPreview = { name: string; body: string }

type ComposerProps = {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  sending: boolean
  replyingTo: ReplyPreview | null
  onCancelReply: () => void
  onTyping: (isTyping: boolean) => void
  onFocus?: () => void
  textareaRef: RefObject<HTMLTextAreaElement | null>
}

/**
 * Message composer in the Instagram manner: one slim rounded field with a hairline border and almost no padding,
 * and a quiet "Send" word at its end that appears once there is something to send. An optional "replying to"
 * strip sits above it. Enter sends with a physical keyboard, Shift+Enter adds a line; on touch devices Enter
 * stays a newline. Enter is ignored while an input method is composing (Arabic, CJK).
 *
 * There is deliberately no focus ring box around the field: the caret and the border colour show focus.
 */
export function Composer({
  value,
  onChange,
  onSubmit,
  sending,
  replyingTo,
  onCancelReply,
  onTyping,
  onFocus,
  textareaRef,
}: ComposerProps) {
  const canSend = value.trim().length >= MESSAGE_MIN && !sending

  useEffect(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    textarea.style.height = "auto"
    textarea.style.height = `${Math.min(textarea.scrollHeight, MAX_HEIGHT)}px`
    textarea.style.overflowY = textarea.scrollHeight > MAX_HEIGHT ? "auto" : "hidden"
  }, [value, textareaRef])

  return (
    <form
      className="shrink-0 px-3 pb-2 pt-1 sm:px-5 sm:pb-3"
      onSubmit={(event) => {
        event.preventDefault()
        if (canSend) onSubmit()
      }}
    >
      {replyingTo && (
        <div className="mb-1.5 flex items-center gap-2 rounded-xl bg-ds-card-nested px-3 py-1.5">
          <ReplyIcon size={14} className="shrink-0 text-ds-accent-icon" />
          <div className="min-w-0 flex-1">
            <p dir="auto" className="ds-caption truncate">
              <span className="font-semibold text-ds-text-on-card">Replying to {replyingTo.name}</span>
              <span className="text-ds-muted-on-card"> · {replyingTo.body}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            aria-label="Cancel reply"
            className="ds-focus inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ds-muted-on-card hover:bg-ds-card"
          >
            <CloseIcon size={14} />
          </button>
        </div>
      )}

      <div className="flex items-end rounded-[1.375rem] border border-ds-border bg-transparent py-1 pl-4 pr-1.5 transition-colors focus-within:border-ds-muted-on-card">
        <textarea
          ref={textareaRef}
          dir="auto"
          aria-label="Write a message"
          rows={1}
          maxLength={MESSAGE_MAX}
          placeholder="Message…"
          value={value}
          onChange={(event) => {
            onChange(event.target.value)
            onTyping(event.target.value.trim().length > 0)
          }}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing &&
              window.matchMedia("(pointer: fine)").matches
            ) {
              event.preventDefault()
              if (canSend) onSubmit()
            }
          }}
          onFocus={onFocus}
          onBlur={() => onTyping(false)}
          className="min-h-8 max-h-[7.5rem] min-w-0 flex-1 resize-none bg-transparent py-1 text-base leading-6 text-ds-text-on-card outline-none placeholder:text-ds-muted-on-card rtl:font-[family-name:var(--font-arabic)] rtl:text-lg rtl:leading-[1.9]"
        />
        {value.length >= MESSAGE_MAX - 50 && (
          <span className="ds-caption shrink-0 self-center px-2 tabular-nums text-ds-muted-on-card" aria-live="polite">
            {value.length}/{MESSAGE_MAX}
          </span>
        )}
        <button
          type="submit"
          disabled={!canSend}
          aria-label="Send message"
          className={`ds-focus min-h-8 shrink-0 self-end rounded-full px-3 text-sm font-semibold text-ds-accent-text transition-opacity hover:opacity-80 ${
            value.trim() ? "opacity-100" : "pointer-events-none opacity-0"
          } disabled:opacity-40`}
          tabIndex={value.trim() ? 0 : -1}
        >
          Send
        </button>
      </div>
    </form>
  )
}
