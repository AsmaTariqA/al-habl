"use client"

import { Modal } from "@/components/ui"
import type { Room } from "@/types/circle"
import { InvitePanel } from "../InvitePanel"
import { ModalPanel } from "../parts"

/** "Invite people": the shareable link of a private circle plus e-mail invitations, for a circle you administer. */
export function InvitePeopleModal({
  open,
  onClose,
  room,
  loadLink,
  onInviteEmails,
}: {
  open: boolean
  onClose: () => void
  room: Room | null
  loadLink: (room: Room) => Promise<string | null>
  onInviteEmails: (room: Room, emails: string[]) => Promise<void>
}) {
  return (
    <Modal open={open} onClose={onClose} title="Invite people" description={room?.name ?? ""}>
      <ModalPanel className="p-4 sm:p-6">
        {/* mounted only while open: the link is fetched when the dialog is shown */}
        {open && room ? (
          <InvitePanel
            key={room.id}
            room={room}
            loadLink={() => loadLink(room)}
            onInviteEmails={(emails) => onInviteEmails(room, emails)}
          />
        ) : null}
      </ModalPanel>
    </Modal>
  )
}
