"use client"

import { useEffect, useId, useRef } from "react"
import type { PointerEvent, ReactNode } from "react"
import { IconButton } from "./IconButton"
import { CloseIcon } from "./icons"
import styles from "./modal.module.css"

/**
 * Dialog: large rounded panel, centered display title + subtitle. On a phone (below 640px) it is a bottom sheet instead:
 * full width, pinned to the bottom edge, and it can be pulled down by its title to close.
 *
 * The title stays put and the content scrolls beneath it, so the close control (always top-right: consistent, expected
 * position, moved from the mockups' bottom-right per design feedback) is in reach however long the content is.
 * Esc and a tap on the backdrop close it too.
 */
export type ModalProps = {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  /** lg = wide dialogs (archive lists) */
  size?: "md" | "lg"
  children: ReactNode
}

/** how far (px) the sheet has to be pulled down before letting go closes it */
const PULL_TO_CLOSE = 96
const isSheet = () => window.matchMedia("(max-width: 639.98px)").matches

export function Modal({ open, onClose, title, description, size = "md", children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const pull = useRef<{ startY: number; dy: number } | null>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) {
      panel.current?.style.removeProperty("transform") // a sheet that was pulled down to close opens fresh next time
      dialog.showModal()
    }
    if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    if (!open) return
    const previous = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  function pullStart(e: PointerEvent<HTMLElement>) {
    if (!isSheet() || (e.target as HTMLElement).closest("button")) return
    pull.current = { startY: e.clientY, dy: 0 }
    if (panel.current) panel.current.style.transition = "none"
  }
  function pullMove(e: PointerEvent<HTMLElement>) {
    const p = pull.current
    if (!p || !panel.current) return
    p.dy = Math.max(0, e.clientY - p.startY)
    panel.current.style.transform = `translateY(${p.dy}px)`
  }
  function pullEnd() {
    const p = pull.current
    pull.current = null
    const el = panel.current
    if (!p || !el) return
    if (p.dy > PULL_TO_CLOSE) return onClose() // it closes right away, so the offset stays until the next open
    el.style.transition = "transform 0.2s ease-out"
    el.style.transform = ""
  }

  return (
    <dialog
      ref={ref}
      className={size === "lg" ? `${styles.dialog} ${styles.wide}` : styles.dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div ref={panel} className="flex max-h-[inherit] flex-col overflow-hidden rounded-ds-card bg-ds-modal text-ds-text max-sm:rounded-b-none">
        <div
          className="relative shrink-0 touch-none px-6 pb-4 pt-2 sm:touch-auto sm:px-8 sm:pb-0 sm:pt-8"
          onPointerDown={pullStart}
          onPointerMove={pullMove}
          onPointerUp={pullEnd}
          onPointerCancel={pullEnd}
        >
          {/* the grab handle of the phone sheet */}
          <div aria-hidden="true" className="mx-auto mb-2 h-1 w-10 rounded-full bg-ds-text-muted/40 sm:hidden" />
          <IconButton label="Close" variant="gold" size="md" onClick={onClose} className="absolute right-4 top-4">
            <CloseIcon size={20} />
          </IconButton>
          <div className="px-12 text-center">
            <h2 id={titleId} className="ds-display-md">
              {title}
            </h2>
            {description ? <p className="ds-body mt-1 text-ds-text-muted">{description}</p> : null}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 pb-6 pt-2 max-sm:pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:px-8 sm:pb-8 sm:pt-6">{children}</div>
      </div>
    </dialog>
  )
}
