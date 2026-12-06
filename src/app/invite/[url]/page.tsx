import type { Metadata } from "next"
import { InviteView } from "@/features/auth/InviteView"

export const metadata: Metadata = {
  title: "Join a study circle",
  description: "Join an Al-Habl study circle: one ayah a day, studied together.",
}

/** The shareable link of a public or closed circle. (Private circles use /invite/<circle>/<token>.) */
export default async function PublicInvitePage({ params }: { params: Promise<{ url: string }> }) {
  const { url } = await params
  return <InviteView url={decodeURIComponent(url)} />
}
