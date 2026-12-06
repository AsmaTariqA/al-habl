import type { Metadata } from "next"
import { Suspense } from "react"
import { ProfilePreview } from "./ProfilePreview"

export const metadata: Metadata = {
  title: "Profile preview (design system)",
  robots: { index: false, follow: false },
}

export default function ProfilePreviewPage() {
  return (
    <Suspense fallback={null}>
      <ProfilePreview />
    </Suspense>
  )
}
