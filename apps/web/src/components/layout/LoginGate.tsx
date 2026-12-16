import { useEffect, useState } from 'react';
import { LogIn, UserPlus } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { isBackendEnabled } from '@/api/config';
import { isBackendAvailable } from '@/api/client';
import { useAuthStore } from '@/store/authStore';

/* =========================================================================
   The sign-in ask (revisions 11/12).

   Shown BEFORE the tour and the assumptions (welcome) gate, which AppShell
   enforces by not mounting either until this settles. It is an ask, not a
   wall: "Continue without an account" is always there, and when no API is
   configured (the APK, a static build) it never appears at all.

   A cold hosted API must not park the whole app: the initial probe races a
   six-second budget, after which the tour proceeds and sign-in stays
   available from the top bar and the Saved runs dialog.
   ========================================================================= */

const PROBE_BUDGET_MS = 6_000;

function delay(ms: number): Promise<'timeout'> {
  return new Promise((resolve) => setTimeout(() => resolve('timeout'), ms));
}

export function LoginGate({
  open,
  initial,
  onFinish,
}: {
  /** Whether the dialog should be on screen. */
  open: boolean;
  /** True for the first-run sequence; false when reopened from the top bar. */
  initial: boolean;
  onFinish: () => void;
}) {
  const user = useAuthStore((s) => s.user);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (!isBackendEnabled()) {
      onFinish();
      return;
    }
    let cancelled = false;
    setShowForm(false);
    setError(null);

    void (async () => {
      const store = useAuthStore.getState();
      const available = await Promise.race([
        isBackendAvailable().then((value) => (value ? 'up' : 'down') as 'up' | 'down'),
        delay(PROBE_BUDGET_MS),
      ]);
      if (cancelled) return;
      store.setBackendAvailable(available === 'up');

      if (available === 'up') {
        const me = await store.refresh();
        if (cancelled) return;
        if (me) {
          if (initial) onFinish();
          else setShowForm(true);
          return;
        }
      } else if (initial) {
        // Slow or absent API on the first run: let the tour proceed. The
        // sign-in ask remains reachable from the top bar.
        onFinish();
        return;
      }
      if (!cancelled) setShowForm(true);
    })();

    return () => {
      cancelled = true;
    };
    // onFinish is stable enough from AppShell (two setState calls); re-running
    // the probe on every render would just re-ask the API.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initial]);

  if (!open) return null;

  const finish = () => onFinish();

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const store = useAuthStore.getState();
      if (mode === 'register') {
        await store.register(name.trim(), email.trim(), password);
      } else {
        await store.login(email.trim(), password);
      }
      finish();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Sign-in did not work. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open && showForm} onOpenChange={(next) => !next && finish()}>
      <DialogContent className="max-w-md" showCloseButton={false}>
        {user ? (
          <>
            <DialogHeader>
              <DialogTitle>Signed in</DialogTitle>
              <DialogDescription>
                You are signed in as {user.displayName} ({user.email}).
                {user.isAdmin ? ' This is an admin account.' : ''} Saved runs sync to this account.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={async () => {
                  await useAuthStore.getState().logout();
                  finish();
                }}
              >
                Sign out
              </Button>
              <Button onClick={finish}>Continue</Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>{mode === 'register' ? 'Create an account' : 'Sign in'}</DialogTitle>
              <DialogDescription>
                Optional. Signing in keeps your saved runs in your account, so they survive clearing
                this browser. You can use QuakeStudio without one.
              </DialogDescription>
            </DialogHeader>

            <form onSubmit={submit} className="space-y-3">
              {mode === 'register' ? (
                <div className="space-y-1.5">
                  <Label htmlFor="login-name">Name</Label>
                  <Input
                    id="login-name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    autoComplete="name"
                    required
                  />
                </div>
              ) : null}
              <div className="space-y-1.5">
                <Label htmlFor="login-email">Email</Label>
                <Input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  autoComplete="username"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="login-password">Password</Label>
                <Input
                  id="login-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  minLength={mode === 'register' ? 8 : undefined}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  required
                />
                {mode === 'register' ? (
                  <p className="text-xs text-muted-foreground">At least 8 characters.</p>
                ) : null}
              </div>

              {error ? (
                <p role="alert" className="rounded-app bg-danger/10 px-3 py-2 text-sm text-danger">
                  {error}
                </p>
              ) : null}

              <DialogFooter className="gap-2">
                <Button type="button" variant="ghost" onClick={finish} disabled={busy}>
                  Continue without an account
                </Button>
                <Button type="submit" disabled={busy || !showForm}>
                  {busy ? 'Working…' : mode === 'register' ? 'Create account' : 'Sign in'}
                </Button>
              </DialogFooter>
            </form>

            <p className="text-center text-sm text-muted-foreground">
              {mode === 'login' ? (
                <>
                  New here?{' '}
                  <button
                    type="button"
                    className="font-medium text-foreground underline-offset-2 hover:underline"
                    onClick={() => setMode('register')}
                  >
                    <UserPlus className="mr-1 inline size-3.5" aria-hidden="true" />
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    className="font-medium text-foreground underline-offset-2 hover:underline"
                    onClick={() => setMode('login')}
                  >
                    <LogIn className="mr-1 inline size-3.5" aria-hidden="true" />
                    Sign in
                  </button>
                </>
              )}
            </p>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
