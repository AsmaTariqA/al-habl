"use client"

import { Suspense, useState } from "react"
import { useSearchParams } from "next/navigation"
import { AuthShell } from "@/components/auth/AuthShell"
import { Button, Card, LogInIcon } from "@/components/ui"
import { getAuthorizationUrl } from "@/lib/auth"

/**
 * Sign-in screen (docs/app-flow.md, step 1): one action, "Sign in with Quran.Foundation", then OAuth,
 * then Profile. Built from the design-system primitives; matches the login mockup in design/.
 */

const ERRORS: Record<string, string> = {
  auth_failed: "Authentication failed. Please try again.",
  missing_code: "The sign-in response was incomplete. Please try again.",
}

function LoginCard() {
  const error = useSearchParams().get("error")
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const message = failed
    ? "We couldn't open Quran.Foundation. Check your connection and try again."
    : error
      ? (ERRORS[error] ?? "Something went wrong while signing in. Please try again.")
      : null

  async function signIn() {
    setBusy(true)
    setFailed(false)
    try {
      window.location.href = await getAuthorizationUrl()
    } catch {
      setBusy(false)
      setFailed(true)
    }
  }

  return (
    <Card
      className="ds-swap flex flex-col gap-4 px-4 pb-4 pt-[4.5rem] sm:px-6 sm:pb-6 lg:pt-[5rem]"
      notchPosition="top-left"
      notch={
        <p className="ds-display-md px-2 pb-1 text-ds-text">Sign in</p>
      }
    >
      <Card tone="nested" radius="md" className="flex flex-col items-center gap-3 px-6 py-8 text-center sm:py-10">
        <h1 className="ds-display-xl">Al Habl</h1>
        <p className="ds-display-sm italic text-ds-accent-text">The Rope of Allah</p>
        <p className="ds-body-lg max-w-[28rem] text-ds-muted-on-card">
          Circle of believers aligned on the same ayah, the same lenses, and the same rhythm.
        </p>
      </Card>

      {message ? (
        <p
          role="alert"
          className="ds-small rounded-ds-inner border border-ds-danger-on-card/40 bg-ds-danger-on-card/10 px-4 py-3 text-ds-danger-on-card"
        >
          {message}
        </p>
      ) : null}

      <Button
        size="lg"
        icon={<LogInIcon size={26} />}
        iconPosition="end"
        onClick={signIn}
        disabled={busy}
        aria-busy={busy}
        className="w-full justify-between pl-8 max-sm:pl-5! max-sm:text-base!"
      >
        {busy ? "Opening Quran.Foundation…" : "Sign in with Quran.Foundation"}
      </Button>

      <p className="ds-small px-2 pb-1 text-center text-ds-muted-on-card">
        We use Quran.Foundation OAuth for secure, private sign-in. Al-Habl never sees your password.
      </p>
    </Card>
  )
}

export function LoginView() {
  return (
    <AuthShell>
      <Suspense fallback={null}>
        <LoginCard />
      </Suspense>
    </AuthShell>
  )
}
