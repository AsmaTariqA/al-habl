"use client"

import { useSyncExternalStore, type ReactNode } from "react"
import { AuthShell } from "@/components/auth/AuthShell"
import { Button, Card } from "@/components/ui"
import { isSessionExpired, subscribeSessionExpired } from "@/lib/session-expired"

/** Wraps the signed-in screens: once the sign-in has ended, they are replaced by a request to sign in again. */
export function SessionGate({ children }: { children: ReactNode }) {
  const expired = useSyncExternalStore(subscribeSessionExpired, isSessionExpired, () => false)
  if (!expired) return <>{children}</>

  return (
    <AuthShell>
      <Card
        className="ds-swap flex flex-col gap-4 px-4 pb-4 pt-[4.5rem] sm:px-6 sm:pb-6 lg:pt-[5rem]"
        notchPosition="top-left"
        notch={<p className="ds-display-md px-2 pb-1 text-ds-text">Signed out</p>}
      >
        <Card tone="nested" radius="md" className="flex flex-col gap-3 px-6 py-8" role="alert">
          <h1 className="ds-display-md">Please sign in again</h1>
          <p className="ds-body text-ds-muted-on-card">
            Your sign-in has ended. Your circles, streak and notes are safe, and they&apos;ll be here once you sign in.
          </p>
        </Card>
        <Button href="/auth/login" size="lg" className="w-full">
          Sign in again
        </Button>
      </Card>
    </AuthShell>
  )
}
