'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AuthShell } from '@/components/auth/AuthShell';
import { Button, Card } from '@/components/ui';

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleCallback = async () => {
      try {
        const code = searchParams.get('code');
        const state = searchParams.get('state');
        const errorParam = searchParams.get('error');

        if (errorParam) {
          setError(`OAuth error: ${errorParam}`);
          return;
        }

        if (!code || !state) {
          setError('Missing authorization code or state');
          return;
        }

        // Verify state matches (security check)
        const storedState = typeof window !== 'undefined'
          ? sessionStorage.getItem('oauth_state')
          : null;

        if (state !== storedState) {
          setError('State mismatch - possible CSRF attack');
          return;
        }

        const codeVerifier = typeof window !== 'undefined'
          ? sessionStorage.getItem('pkce_code_verifier')
          : null;

        if (!codeVerifier) {
          setError('Missing PKCE code verifier');
          return;
        }

        // Exchange code for tokens via our API with the PKCE verifier
        const response = await fetch('/api/auth/callback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, codeVerifier }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          setError(errorData.error || 'Authentication failed');
          return;
        }

        const data = await response.json();
        if (!data.success) {
          setError(data.error || 'Authentication failed');
          return;
        }

        sessionStorage.removeItem('pkce_code_verifier');
        sessionStorage.removeItem('oauth_state');
        localStorage.setItem('qf_token', data.access_token);
        localStorage.setItem('qf_user_id', data.userId);


        // Login lands on Profile, unless the person came from a private-circle invite link: then back to that invite.
        // replace() keeps the one-time ?code= URL out of history.
        let next = '/profile';
        try {
          const pending = localStorage.getItem('al-habl-pending-invite');
          if (pending && pending.startsWith('/invite/')) {
            next = pending;
            localStorage.removeItem('al-habl-pending-invite');
          }
        } catch {
          /* private mode */
        }
        window.location.replace(next);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        setLoading(false);
      }
    };

    handleCallback();
  }, [searchParams, router]);

  if (loading) return <Progress />;

  if (error) {
    return (
      <AuthShell>
        <Card
          className="ds-swap flex flex-col gap-4 px-4 pb-4 pt-[4.5rem] sm:px-6 sm:pb-6 lg:pt-[5rem]"
          notchPosition="top-left"
          notch={<p className="ds-display-md px-2 pb-1 text-ds-text">Sign-in failed</p>}
        >
          <Card tone="nested" radius="md" className="flex flex-col gap-3 px-6 py-8">
            <h1 className="ds-display-md">We couldn&apos;t finish signing you in</h1>
            <p role="alert" className="ds-body text-ds-muted-on-card">
              Nothing was saved and you are not signed in. Please try again.
            </p>
            <p className="ds-caption text-ds-muted-on-card">Details: {error}</p>
          </Card>
          <Button href="/auth/login" size="lg" className="w-full">
            Back to sign in
          </Button>
        </Card>
      </AuthShell>
    );
  }

  return null;
}

/** Shown while the code is exchanged for a session (usually under a second). */
function Progress() {
  return (
    <AuthShell>
      <Card
        className="flex flex-col gap-4 px-4 pb-4 pt-[4.5rem] sm:px-6 sm:pb-6 lg:pt-[5rem]"
        notchPosition="top-left"
        notch={<p className="ds-display-md px-2 pb-1 text-ds-text">Signing in</p>}
      >
        <Card tone="nested" radius="md" className="flex flex-col gap-4 px-6 py-8" role="status" aria-live="polite">
          <h1 className="ds-display-md">Signing you in…</h1>
          <p className="ds-body text-ds-muted-on-card">Confirming with Quran.Foundation. This takes a moment.</p>
          <span aria-hidden="true" className="relative block h-1.5 overflow-hidden rounded-full bg-ds-border">
            <span className="absolute inset-y-0 left-0 w-1/3 ds-slide rounded-full bg-ds-accent" />
          </span>
        </Card>
      </Card>
    </AuthShell>
  );
}

export default function CallbackPage() {
  return (
    <Suspense fallback={<Progress />}>
      <CallbackContent />
    </Suspense>
  );
}
