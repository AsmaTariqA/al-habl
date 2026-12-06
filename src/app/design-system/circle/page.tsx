import type { Metadata } from "next"
import { Suspense } from "react"
import { CirclePreview } from "./CirclePreview"

export const metadata: Metadata = {
  title: "Circle preview (design system)",
  robots: { index: false, follow: false },
}

export default function CirclePreviewPage() {
  return (
    <Suspense fallback={null}>
      <CirclePreview />
    </Suspense>
  )
}
