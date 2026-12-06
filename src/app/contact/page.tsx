import type { Metadata } from "next"
import { ContactView } from "@/features/contact/ContactView"
import { buildPageMetadata } from "@/lib/metadata/site"

export const metadata: Metadata = buildPageMetadata({
  title: "Contact us",
  description: "Write to the Al-Habl team: a question, something that isn't working, or an idea for your study circle.",
})

export default function ContactPage() {
  return <ContactView />
}
