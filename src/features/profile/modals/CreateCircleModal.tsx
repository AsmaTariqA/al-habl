"use client"

import { useState } from "react"
import { Button, Input, Modal, Textarea } from "@/components/ui"
import { InvitePanel } from "../InvitePanel"
import type { Room } from "@/types/circle"
import { FieldLabel, FormError, ModalPanel, PrivacyChoice, type Privacy } from "../parts"

/**
 * "Create a study circle": name, public/private, optional description (docs/app-flow.md, Profile).
 * `onCreate` talks to Quran.Foundation through the app's own route; this component only owns the form.
 */
export type CreateCircleInput = { name: string; description: string; privacy: Privacy }

export function CreateCircleModal({
  open,
  onClose,
  onCreate,
  onEnter,
  loadLink,
  onInviteEmails,
}: {
  open: boolean
  onClose: () => void
  onCreate: (input: CreateCircleInput) => Promise<{ room: Room; inviteCode: string | null }>
  onEnter: (roomId: string) => void
  loadLink: (room: Room) => Promise<string | null>
  onInviteEmails: (room: Room, emails: string[]) => Promise<void>
}) {
  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [privacy, setPrivacy] = useState<Privacy>("private")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<{ room: Room; inviteCode: string | null } | null>(null)

  function close() {
    onClose()
    // reset after the dialog has gone, so the closing frame does not flash empty
    window.setTimeout(() => {
      setName("")
      setDescription("")
      setPrivacy("private")
      setError(null)
      setCreated(null)
    }, 250)
  }

  async function submit() {
    if (!name.trim()) {
      setError("Give your circle a name first.")
      return
    }
    setBusy(true)
    setError(null)
    try {
      setCreated(await onCreate({ name, description, privacy }))
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't create your circle. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  if (created) {
    const room: Room = { ...created.room, privacy, is_public: privacy === "public", url: created.room.url ?? created.inviteCode ?? undefined }
    return (
      <Modal open={open} onClose={close} title="Your circle is ready" description={created.room.name}>
        <ModalPanel className="flex flex-col gap-4 p-4 sm:p-6">
          <InvitePanel
            room={room}
            loadLink={() => loadLink(room)}
            onInviteEmails={(emails) => onInviteEmails(room, emails)}
          />
          <Button size="lg" onClick={() => onEnter(created.room.id)} className="w-full">
            Enter the circle
          </Button>
        </ModalPanel>
      </Modal>
    )
  }

  return (
    <Modal open={open} onClose={close} title="Create a study circle" description="Create a focused space for your daily return.">
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <ModalPanel
          notchPosition="bottom-right"
          notchTight
          notch={
            <Button type="submit" disabled={busy} size="md">
              {busy ? "Creating…" : "Create"}
            </Button>
          }
          className="flex flex-col gap-4 p-5 pb-24 sm:p-7 sm:pb-24"
        >
          <div className="flex flex-col gap-2">
            <FieldLabel htmlFor="circle-name">Circle name</FieldLabel>
            <Input
              id="circle-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Morning Brothers"
              maxLength={60}
              autoComplete="off"
              className="mx-auto w-full max-w-[22rem]"
            />
          </div>

          <div className="flex flex-col gap-2">
            <FieldLabel>Circle type</FieldLabel>
            <PrivacyChoice value={privacy} onChange={setPrivacy} />
          </div>

          <div className="flex flex-col gap-2">
            <FieldLabel htmlFor="circle-description">
              Description <span className="font-normal not-italic">· optional</span>
            </FieldLabel>
            <Textarea
              id="circle-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What will your circle study?"
              maxLength={240}
              className="mx-auto max-w-[28rem]"
            />
          </div>

          <FormError>{error}</FormError>
        </ModalPanel>
      </form>
    </Modal>
  )
}
