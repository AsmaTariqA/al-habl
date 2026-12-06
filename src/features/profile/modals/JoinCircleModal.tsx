"use client"

import { useState } from "react"
import { Button, Input, Modal } from "@/components/ui"
import type { Room } from "@/types/circle"
import { FindCircles } from "../FindCircles"
import { FormError, ModalPanel } from "../parts"

/**
 * "Join a study circle": search public circles by name, or paste an invite link / code for a private one.
 * Data comes from Quran.Foundation rooms; this component owns the invite form.
 */
export function JoinCircleModal({
  open,
  onClose,
  loadPublic,
  onJoin,
  onJoinInvite,
  joinedIds,
}: {
  open: boolean
  onClose: () => void
  loadPublic: (query: string) => Promise<Room[]>
  onJoin: (room: Room) => Promise<string | void>
  /** resolves with a note when the invite does not open the circle at once */
  onJoinInvite: (input: string) => Promise<string | void>
  joinedIds: string[]
}) {
  const [invite, setInvite] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function joinInvite() {
    if (!invite.trim()) return setError("Paste an invite link or code first.")
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      const note = await onJoinInvite(invite)
      if (note) {
        setNotice(note)
        setBusy(false)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't use that invite.")
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Join a study circle" description="Find a public circle or join one privately.">
      <ModalPanel className="flex flex-col gap-4 p-5 sm:p-7">
        <div className="text-center">
          <h3 className="ds-display-sm">Find a circle</h3>
          <p className="ds-small text-ds-muted-on-card">Search public circles by name.</p>
        </div>

        {/* mounted only while open: the list loads when the dialog is shown */}
        {open ? <FindCircles framed tile="inverse" loadPublic={loadPublic} onJoin={onJoin} joinedIds={joinedIds} maxHeight="max-h-[19rem]" /> : null}

        <form
          className="flex flex-col gap-2 sm:flex-row"
          onSubmit={(e) => {
            e.preventDefault()
            void joinInvite()
          }}
        >
          <Input
            tone="light"
            aria-label="Invite link or code"
            placeholder="Paste an invite link or circle code…"
            value={invite}
            onChange={(e) => setInvite(e.target.value)}
            autoComplete="off"
            className="flex-1"
          />
          <Button type="submit" size="md" disabled={busy} className="justify-center">
            {busy ? "Joining…" : "Join"}
          </Button>
        </form>
        <p className="ds-small text-center text-ds-muted-on-card">Private circles are joined with an invite link from their admin: paste it here.</p>
        {notice ? (
          <p role="status" className="ds-small rounded-ds-inner bg-ds-gold/15 px-4 py-3 text-center font-semibold text-ds-accent-text">
            {notice}
          </p>
        ) : null}
        <FormError>{error}</FormError>
      </ModalPanel>
    </Modal>
  )
}
