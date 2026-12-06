import type { Metadata } from "next"
import { LoginView } from "@/features/auth/LoginView"
import { buildPageMetadata } from "@/lib/metadata/site"

export const metadata: Metadata = buildPageMetadata({
  title: "Sign in",
  description:
    "Sign in with Quran.Foundation to join your Al-Habl study circle: one ayah a day, studied together.",
})

export default function AuthLoginPage() {
  return <LoginView />
}
