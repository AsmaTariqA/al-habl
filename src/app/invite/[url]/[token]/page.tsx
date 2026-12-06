import type { Metadata } from "next"
import { InviteView } from "@/features/auth/InviteView"

export const metadata: Metadata = {
  title: "You're invited",
  description: "Join a private Al-Habl study circle with its invite link.",
  robots: { index: false, follow: false }, // the link carries a secret token
}

export default async function InvitePage({ params }: { params: Promise<{ url: string; token: string }> }) {
  const { url, token } = await params
  return <InviteView url={decodeURIComponent(url)} token={decodeURIComponent(token)} />
}
