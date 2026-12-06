import type { Metadata } from "next"
import { Showcase } from "./Showcase"

// TEMPORARY: visual verification of the UI foundation. Remove before launch.
export const metadata: Metadata = {
  title: "Design system",
  robots: { index: false, follow: false },
}

export default function DesignSystemPage() {
  return <Showcase />
}
